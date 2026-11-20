"""Routes : gestion des comptes et authentification."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.archives import magasin_codes
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import (
    NOM_COOKIE_SESSION,
    code_equipe_requis,
    creer_session,
    hacher_jeton,
    hacher_mot_de_passe,
    poser_cookie_session,
    supprimer_cookie_session,
    utilisateur_authentifie,
    utilisateur_courant,
    verifier_mot_de_passe_ou_factice,
)
from app.models.comptes import Session as SessionModel
from app.models.comptes import Utilisateur
from app.schemas.comptes import (
    Connexion,
    Inscription,
    MiseAJourUtilisateur,
    UtilisateurPublic,
)
from app.services import code_equipe, journal

router = APIRouter(prefix="/comptes", tags=["comptes"])


@router.post(
    "/inscription",
    response_model=UtilisateurPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Inscrire un nouvel utilisateur",
)
@limiter.limit("10/hour")
def inscription(
    request: Request,
    body: Inscription,
    response: Response,
    db: Session = Depends(get_db),
) -> Utilisateur:
    """Crée un compte créateur ou archiveur.

    L'acceptation des conditions est obligatoire. Pour les archiveurs,
    l'organisation, le téléphone et la garantie de détention des droits
    sont exigés. L'inscription administrateur n'est pas publique.
    """
    existant = db.scalar(
        select(Utilisateur).where(Utilisateur.email == body.email.lower().strip())
    )
    if existant:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cette adresse email est déjà enregistrée",
        )

    mot_de_passe_hash = hacher_mot_de_passe(body.mot_de_passe)
    nouvel_utilisateur = Utilisateur(
        email=body.email.lower().strip(),
        nom=body.nom.strip(),
        role=body.role,
        organisation=body.organisation.strip() if body.organisation else None,
        telephone=body.telephone.strip() if body.telephone else None,
        mot_de_passe_hash=mot_de_passe_hash,
        # D3 : un nouvel archiveur est vérifié par l'équipe avant de publier.
        statut_verification="a_verifier" if body.role == "archiveur" else "verifie",
    )
    db.add(nouvel_utilisateur)
    db.flush()

    # Traçabilité immuable dans le journal (règle 12)
    journal.ecrire(
        db,
        acteur=str(nouvel_utilisateur.id),
        action="compte.inscription",
        objet=nouvel_utilisateur,
        details={"role": nouvel_utilisateur.role},
    )

    _, jeton = creer_session(db, nouvel_utilisateur.id, rester_connecte=False)
    poser_cookie_session(response, jeton, rester_connecte=False)
    db.commit()
    db.refresh(nouvel_utilisateur)
    return nouvel_utilisateur


@router.post(
    "/connexion",
    response_model=UtilisateurPublic,
    summary="Se connecter et recevoir un cookie de session",
)
@limiter.limit("5/minute")
def connexion(
    request: Request,
    body: Connexion,
    response: Response,
    db: Session = Depends(get_db),
) -> UtilisateurPublic:
    """Authentifie un utilisateur avec son email et mot de passe.

    Limite : 5 tentatives par minute et par adresse IP.
    Pose un cookie HttpOnly eterna_session.
    """
    utilisateur = db.scalar(
        select(Utilisateur).where(Utilisateur.email == body.email.lower().strip())
    )
    if not verifier_mot_de_passe_ou_factice(
        utilisateur.mot_de_passe_hash if utilisateur else None, body.mot_de_passe
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants incorrects",
        )

    # La connexion de l'équipe Eterna (admin) est inscrite au journal
    if utilisateur.role == "admin":
        journal.ecrire(
            db,
            acteur=str(utilisateur.id),
            action="connexion.equipe",
            objet=utilisateur,
        )

    session, jeton = creer_session(
        db, utilisateur.id, rester_connecte=body.rester_connecte
    )
    poser_cookie_session(response, jeton, rester_connecte=body.rester_connecte)
    db.commit()
    # L'équipe Eterna passe ensuite par le code de sécurité (A4, /equipe/code).
    return _public(utilisateur, code_equipe_requis(utilisateur, session))


@router.post(
    "/deconnexion",
    summary="Se déconnecter et invalider la session",
)
def deconnexion(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    """Invalide la session en cours et efface le cookie."""
    jeton = request.cookies.get(NOM_COOKIE_SESSION)
    if not jeton:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            jeton = auth_header[7:].strip()

    if jeton:
        jeton_hash = hacher_jeton(jeton)
        session_active = db.scalar(
            select(SessionModel).where(SessionModel.jeton_hash == jeton_hash)
        )
        if session_active:
            user_id = session_active.utilisateur_id
            db.delete(session_active)
            journal.ecrire(
                db,
                acteur=str(user_id),
                action="compte.deconnexion",
                objet=("utilisateur", user_id),
            )
            db.commit()

    supprimer_cookie_session(response)
    return {"statut": "deconnecte"}


@router.get(
    "/moi",
    response_model=UtilisateurPublic,
    summary="Profil de l'utilisateur connecté",
)
def moi(
    request: Request,
    utilisateur: Utilisateur = Depends(utilisateur_authentifie),
) -> UtilisateurPublic:
    """Renvoie les données publiques de l'utilisateur connecté.

    Joignable avant le code de sécurité de l'équipe : `code_requis` dit à l'interface
    d'envoyer un compte admin vers /equipe/code (A4).
    """
    session = getattr(request.state, "session_eterna", None)
    return _public(utilisateur, code_equipe_requis(utilisateur, session))


@router.patch(
    "/moi",
    response_model=UtilisateurPublic,
    summary="Mettre à jour le profil de l'utilisateur connecté",
)
def modifier_moi(
    body: MiseAJourUtilisateur,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> Utilisateur:
    """Met à jour les informations du profil utilisateur."""
    if body.nom is not None:
        utilisateur.nom = body.nom.strip()
    if body.organisation is not None:
        utilisateur.organisation = body.organisation.strip()
    if body.telephone is not None:
        utilisateur.telephone = body.telephone.strip()
    if body.preferences is not None:
        utilisateur.preferences = {
            **(utilisateur.preferences or {}),
            **body.preferences,
        }

    db.commit()
    db.refresh(utilisateur)
    return utilisateur


def _public(utilisateur: Utilisateur, code_requis: bool) -> UtilisateurPublic:
    return UtilisateurPublic.model_validate(utilisateur).model_copy(
        update={"code_requis": code_requis}
    )


# --- A4 · Code de sécurité de l'équipe Eterna ----------------------------------------


class VerificationCode(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(pattern=r"^[0-9]{6}$")


def _session_equipe(
    request: Request,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_authentifie)],
) -> tuple[Utilisateur, SessionModel]:
    """Session d'un compte de l'équipe Eterna, code validé ou non ; 403 pour les autres."""
    if utilisateur.role != "admin":
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Réservé aux comptes de l'équipe Eterna."
        )
    return utilisateur, request.state.session_eterna


SessionEquipe = Annotated[tuple[Utilisateur, SessionModel], Depends(_session_equipe)]


@router.post(
    "/code",
    status_code=status.HTTP_201_CREATED,
    summary="Envoyer le code de sécurité de l'équipe Eterna",
)
@limiter.limit("10/hour")
def envoyer_code_equipe(
    request: Request,
    equipe: SessionEquipe,
    magasin: Annotated[Any, Depends(magasin_codes)],
) -> dict:
    """Code à 6 chiffres (10 min, 5 essais), envoyé par e-mail si SMTP est configuré ;
    sinon, en MODE_DEMO seulement, renvoyé ici (code simulé)."""
    utilisateur, session = equipe
    try:
        envoi = code_equipe.envoyer_code(magasin, session, utilisateur)
    except code_equipe.EnvoiImpossible as erreur:
        raise HTTPException(503, str(erreur)) from None
    return {
        "expire_dans_s": envoi.expire_dans_s,
        "telephone_fin": envoi.telephone_fin,
        "mode_demo": envoi.mode_demo,
        "envoye_a": envoi.envoye_a,
        "code": envoi.code,
        "message": "Mode démo : code simulé" if envoi.mode_demo else None,
    }


@router.post(
    "/code/verification",
    summary="Valider le code de sécurité de l'équipe Eterna",
)
@limiter.limit("20/hour")
def verifier_code_equipe(
    request: Request,
    corps: VerificationCode,
    equipe: SessionEquipe,
    magasin: Annotated[Any, Depends(magasin_codes)],
    db: Session = Depends(get_db),
) -> dict:
    """Code juste : la session ouvre l'espace admin. Faux : message ; 5 essais au plus."""
    utilisateur, session = equipe
    try:
        code_equipe.verifier_code(db, magasin, session, utilisateur, corps.code)
    except code_equipe.TropDEssais as erreur:
        db.commit()  # le blocage reste inscrit au journal
        raise HTTPException(429, str(erreur)) from None
    except code_equipe.CodeRefuse as erreur:
        raise HTTPException(400, str(erreur)) from None
    db.commit()
    return {"statut": "valide", "destination": "/admin"}
