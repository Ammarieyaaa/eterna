"""Routes : gestion des comptes et authentification."""

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import (
    NOM_COOKIE_SESSION,
    creer_session,
    hacher_jeton,
    hacher_mot_de_passe,
    poser_cookie_session,
    supprimer_cookie_session,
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
from app.services import journal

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
) -> Utilisateur:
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

    _, jeton = creer_session(db, utilisateur.id, rester_connecte=body.rester_connecte)
    poser_cookie_session(response, jeton, rester_connecte=body.rester_connecte)
    db.commit()
    return utilisateur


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
    utilisateur: Utilisateur = Depends(utilisateur_courant),
) -> Utilisateur:
    """Renvoie les données publiques de l'utilisateur connecté."""
    return utilisateur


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
