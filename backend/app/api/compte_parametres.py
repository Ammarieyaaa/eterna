"""Paramètres du compte (B10, C13) et « Mot de passe oublié » (A1).

Sécurité :
- « Mot de passe oublié » répond toujours la même chose : on ne révèle pas si une adresse
  a un compte. Le lien est à usage unique, valable 30 minutes ; seule son empreinte est
  stockée. Il part par e-mail (SMTP_*). Sans e-mail configuré, et hors ligne seulement
  (sans HTTPS), il est inscrit dans les journaux du serveur (logger `eterna.courriel`).
  Il n'est jamais renvoyé au navigateur.
- Changer ou réinitialiser le mot de passe ferme les autres sessions.
- Supprimer son compte demande le mot de passe ; les licences sont gardées (comptabilité
  des archiveurs) mais détachées de toute donnée personnelle.
"""

import logging
import uuid
from datetime import timedelta
from typing import Annotated

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import (
    NOM_COOKIE_SESSION,
    generer_jeton_session,
    hacher_jeton,
    hacher_mot_de_passe,
    supprimer_cookie_session,
    utilisateur_courant,
    verifier_mot_de_passe,
)
from app.models import (
    Archive,
    DemandeEducation,
    Facture,
    Favori,
    JetonReinitialisation,
    Licence,
    Utilisateur,
)
from app.models import Session as SessionModel
from app.models.base import maintenant_utc
from app.services import courriel, journal, stockage

router = APIRouter(prefix="/comptes", tags=["comptes"])
Base = Annotated[Session, Depends(get_db)]
Connecte = Annotated[Utilisateur, Depends(utilisateur_courant)]

DUREE_LIEN = timedelta(minutes=30)
journal_courriel = logging.getLogger("eterna.courriel")
logger = logging.getLogger(__name__)


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class DemandeReinitialisation(Strict):
    email: EmailStr


class Reinitialisation(Strict):
    jeton: str = Field(min_length=20, max_length=200)
    mot_de_passe: str = Field(min_length=8, max_length=128)


class ChangementMotDePasse(Strict):
    actuel: str = Field(max_length=128)
    nouveau: str = Field(min_length=8, max_length=128)


class Suppression(Strict):
    mot_de_passe: str = Field(max_length=128)


def _fermer_sessions(
    db: Session, utilisateur_id: uuid.UUID, sauf: str | None = None
) -> None:
    """Ferme les sessions du compte, sauf celle dont le jeton est donné."""
    requete = delete(SessionModel).where(SessionModel.utilisateur_id == utilisateur_id)
    if sauf:
        requete = requete.where(SessionModel.jeton_hash != hacher_jeton(sauf))
    db.execute(requete)


def _envoyer_lien(adresse: str, lien: str) -> None:
    try:
        courriel.envoyer(
            adresse,
            "Votre nouveau mot de passe Eterna",
            "Bonjour,\n\n"
            f"Pour choisir un nouveau mot de passe Eterna : {lien}\n\n"
            f"Ce lien ne sert qu'une fois, pendant {int(DUREE_LIEN.total_seconds() // 60)} "
            "minutes. Si vous n'avez rien demandé, ignorez ce message.\n\n— Eterna\n",
        )
    except courriel.EnvoiCourrielImpossible:
        logger.warning("Lien de réinitialisation non envoyé (e-mail indisponible).")


@router.post("/mot-de-passe-oublie", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("5/hour")
def mot_de_passe_oublie(
    request: Request,
    corps: DemandeReinitialisation,
    arriere_plan: BackgroundTasks,
    db: Base,
) -> dict:
    """Prépare un lien de réinitialisation. Même réponse que le compte existe ou non.

    `par_courriel` dit seulement si le serveur envoie des e-mails (réglage global, le même
    pour toutes les adresses) : l'écran n'annonce le mode démo que quand rien ne part.
    """
    utilisateur = db.scalar(
        select(Utilisateur).where(Utilisateur.email == str(corps.email).lower().strip())
    )
    if utilisateur is not None:
        jeton = generer_jeton_session()
        db.add(
            JetonReinitialisation(
                jeton_hash=hacher_jeton(jeton),
                utilisateur_id=utilisateur.id,
                expire_le=maintenant_utc() + DUREE_LIEN,
            )
        )
        journal.ecrire(
            db,
            acteur=str(utilisateur.id),
            action="compte.reinitialisation_demandee",
            objet=utilisateur,
        )
        db.commit()
        origine = (settings.liste_origines or ["http://localhost:3000"])[0]
        if courriel.configure():
            # Après la réponse : le temps de réponse ne révèle pas si le compte existe.
            arriere_plan.add_task(
                _envoyer_lien,
                utilisateur.email,
                f"{origine}/mot-de-passe/nouveau?jeton={jeton}",
            )
        elif not settings.cookie_secure:
            # En local seulement : en ligne, lire les journaux donnerait tous les comptes.
            journal_courriel.warning(
                "Lien de réinitialisation pour %s : %s/mot-de-passe/nouveau?jeton=%s",
                utilisateur.email,
                origine,
                jeton,
            )
    return {"statut": "envoye", "par_courriel": courriel.configure()}


@router.post("/mot-de-passe/reinitialiser")
@limiter.limit("10/hour")
def reinitialiser(request: Request, corps: Reinitialisation, db: Base) -> dict:
    """Nouveau mot de passe à partir du lien reçu ; le lien ne sert qu'une fois."""
    lien = db.scalar(
        select(JetonReinitialisation).where(
            JetonReinitialisation.jeton_hash == hacher_jeton(corps.jeton)
        )
    )
    if lien is None or lien.utilise_le is not None or lien.expire_le < maintenant_utc():
        raise HTTPException(
            400,
            "Ce lien n'est plus valable. Demandez-en un nouveau : il dure 30 minutes.",
        )
    utilisateur = db.get(Utilisateur, lien.utilisateur_id)
    utilisateur.mot_de_passe_hash = hacher_mot_de_passe(corps.mot_de_passe)
    lien.utilise_le = maintenant_utc()
    # Les autres liens encore valables de ce compte ne servent plus.
    db.execute(
        update(JetonReinitialisation)
        .where(
            JetonReinitialisation.utilisateur_id == utilisateur.id,
            JetonReinitialisation.utilise_le.is_(None),
        )
        .values(utilise_le=maintenant_utc())
    )
    _fermer_sessions(db, utilisateur.id)
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="compte.mot_de_passe_reinitialise",
        objet=utilisateur,
    )
    db.commit()
    return {"statut": "reinitialise"}


@router.post("/moi/mot-de-passe")
@limiter.limit("5/minute")
def changer_mot_de_passe(
    request: Request, corps: ChangementMotDePasse, utilisateur: Connecte, db: Base
) -> dict:
    """Change le mot de passe ; les autres appareils sont déconnectés."""
    if not verifier_mot_de_passe(utilisateur.mot_de_passe_hash, corps.actuel):
        raise HTTPException(400, "Le mot de passe actuel est incorrect.")
    if corps.actuel == corps.nouveau:
        raise HTTPException(
            400, "Le nouveau mot de passe doit être différent de l'actuel."
        )
    utilisateur.mot_de_passe_hash = hacher_mot_de_passe(corps.nouveau)
    _fermer_sessions(db, utilisateur.id, sauf=request.cookies.get(NOM_COOKIE_SESSION))
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="compte.mot_de_passe_change",
        objet=utilisateur,
    )
    db.commit()
    return {"statut": "change"}


@router.get("/moi/donnees")
def mes_donnees(utilisateur: Connecte, db: Base) -> JSONResponse:
    """« Télécharger mes données » : tout ce qu'Eterna garde sur le compte, en JSON."""
    licences = db.scalars(select(Licence).where(Licence.createur_id == utilisateur.id))
    demandes = db.scalars(
        select(DemandeEducation).where(DemandeEducation.createur_id == utilisateur.id)
    )
    favoris = db.scalars(select(Favori).where(Favori.utilisateur_id == utilisateur.id))
    ids_licences = select(Licence.id).where(Licence.createur_id == utilisateur.id)
    factures = db.scalars(select(Facture).where(Facture.licence_id.in_(ids_licences)))
    archives = db.scalars(
        select(Archive).where(Archive.proprietaire_id == utilisateur.id)
    )
    donnees = {
        "exporte_le": maintenant_utc().isoformat(),
        "compte": {
            "id": str(utilisateur.id),
            "email": utilisateur.email,
            "nom": utilisateur.nom,
            "role": utilisateur.role,
            "organisation": utilisateur.organisation,
            "telephone": utilisateur.telephone,
            "cree_le": utilisateur.cree_le.isoformat(),
            "preferences": utilisateur.preferences or {},
        },
        "licences": [
            {
                "numero": lic.numero,
                "sequence_id": str(lic.sequence_id),
                "usage": lic.usage,
                "statut": lic.statut,
                "prix_millimes": lic.prix_millimes,
                "cree_le": lic.cree_le.isoformat(),
            }
            for lic in licences
        ],
        "demandes_education": [
            {
                "id": str(d.id),
                "sequence_id": str(d.sequence_id),
                "etablissement": d.etablissement,
                "decision": d.decision,
                "cree_le": d.cree_le.isoformat(),
            }
            for d in demandes
        ],
        "favoris": [str(f.sequence_id) for f in favoris],
        "factures": [f.numero for f in factures],
        "archives": [
            {"id": str(a.id), "titre": a.titre, "statut": a.statut} for a in archives
        ],
    }
    journal.ecrire(
        db, acteur=str(utilisateur.id), action="compte.export", objet=utilisateur
    )
    db.commit()
    return JSONResponse(
        donnees,
        headers={
            "Content-Disposition": 'attachment; filename="mes-donnees-eterna.json"'
        },
    )


@router.post("/moi/suppression")
@limiter.limit("5/hour")
def supprimer_mon_compte(
    request: Request,
    response: Response,
    corps: Suppression,
    utilisateur: Connecte,
    db: Base,
) -> dict:
    """Supprime le compte : données personnelles effacées, licences gardées sans elles."""
    if not verifier_mot_de_passe(utilisateur.mot_de_passe_hash, corps.mot_de_passe):
        raise HTTPException(400, "Le mot de passe est incorrect.")
    if utilisateur.role == "admin":
        raise HTTPException(
            409, "Un compte de l'équipe Eterna se supprime par un autre membre."
        )
    if db.scalar(
        select(Archive.id).where(Archive.proprietaire_id == utilisateur.id).limit(1)
    ):
        raise HTTPException(
            409,
            "Retirez d'abord vos archives (Paramètres, « Retirer toutes mes archives ») : "
            "les personnes qui ont acheté une licence doivent être prévenues.",
        )
    db.execute(delete(Favori).where(Favori.utilisateur_id == utilisateur.id))
    _fermer_sessions(db, utilisateur.id)
    utilisateur.email = f"supprime-{utilisateur.id}@eterna.invalid"
    utilisateur.nom = "Compte supprimé"
    utilisateur.organisation = None
    utilisateur.telephone = None
    utilisateur.preferences = {}
    utilisateur.rib = None
    utilisateur.mot_de_passe_hash = hacher_mot_de_passe(generer_jeton_session())
    document = utilisateur.cle_document_verification
    utilisateur.cle_document_verification = None
    journal.ecrire(
        db, acteur=str(utilisateur.id), action="compte.supprime", objet=utilisateur
    )
    db.commit()
    # Pièce de vérification de l'archiveur (D3) : effacée avec le compte.
    if document:
        try:
            stockage.supprimer_document(document)
        except Exception:  # noqa: BLE001 (le compte est supprimé ; la pièce sera purgée)
            logger.warning("Pièce de vérification non effacée : %s", document)
    supprimer_cookie_session(response)
    return {"statut": "supprime"}


@router.get("/moi/sessions")
def mes_sessions(utilisateur: Connecte, db: Base) -> dict:
    """Nombre d'appareils connectés au compte (B10, « Sessions ouvertes »)."""
    sessions = db.scalars(
        select(SessionModel).where(
            SessionModel.utilisateur_id == utilisateur.id,
            SessionModel.expire_le > maintenant_utc(),
        )
    )
    return {"total": len(list(sessions))}


@router.post("/moi/sessions/fermer-autres")
def fermer_autres_sessions(request: Request, utilisateur: Connecte, db: Base) -> dict:
    """« Déconnecter les autres appareils » : seule la session de ce navigateur reste."""
    _fermer_sessions(db, utilisateur.id, sauf=request.cookies.get(NOM_COOKIE_SESSION))
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="compte.sessions_fermees",
        objet=utilisateur,
    )
    db.commit()
    return {"total": 1}
