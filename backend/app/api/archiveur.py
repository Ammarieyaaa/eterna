"""Indicateurs du tableau de bord de l'archiveur (C1).

Tout est calculé pour l'archiveur connecté seulement (ses archives, ses séquences,
ses licences vendues). Les montants sont en millimes ; la part de l'archiveur est
celle enregistrée sur chaque licence par l'API (règle 11 : 80 %).
"""

import io
import logging
import re
import uuid
from datetime import datetime, timedelta
from typing import Annotated, Literal

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    Request,
    UploadFile,
)
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import exiger_role, verifier_mot_de_passe
from app.models import Archive, Licence, Sequence, Utilisateur
from app.models.base import maintenant_utc
from app.models.signatures import Attestation
from app.services import courriel, journal, stockage
from app.services.licences import PART_ARCHIVEUR

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/archiveur", tags=["archiveur"])

Archiveur = Annotated[Utilisateur, Depends(exiger_role("archiveur"))]
Base = Annotated[Session, Depends(get_db)]


class Resume(BaseModel):
    secondes_archives: float
    secondes_archives_semaine: float
    sequences_publiees: int
    sequences_publiees_semaine: int
    sequences_a_verifier: int
    # Archives prêtes à vérifier : compteur « À vérifier (1) » du menu de gauche.
    archives_a_verifier: int = 0
    revenus_mois_millimes: int
    part_archiveur_pourcent: int = PART_ARCHIVEUR


def debut_du_mois(maintenant: datetime) -> datetime:
    return maintenant.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


@router.get("/resume", response_model=Resume)
def resume(utilisateur: Archiveur, db: Base) -> Resume:
    """Heures d'archives, séquences publiées, à vérifier, revenus du mois (C1)."""
    maintenant = maintenant_utc()
    semaine = maintenant - timedelta(days=7)
    mes_archives = select(Archive.id).where(Archive.proprietaire_id == utilisateur.id)

    def secondes(depuis: datetime | None = None) -> float:
        requete = select(func.coalesce(func.sum(Archive.duree_s), 0.0)).where(
            Archive.proprietaire_id == utilisateur.id
        )
        if depuis is not None:
            requete = requete.where(Archive.cree_le >= depuis)
        return float(db.scalar(requete) or 0)

    publiees = db.scalar(
        select(func.count(Sequence.id)).where(
            Sequence.archive_id.in_(mes_archives), Sequence.statut == "publiee"
        )
    )
    # « Cette semaine » : séquences publiées d'une archive signée ces 7 derniers jours.
    publiees_semaine = db.scalar(
        select(func.count(Sequence.id)).where(
            Sequence.statut == "publiee",
            Sequence.archive_id.in_(
                select(Attestation.archive_id).where(
                    Attestation.archive_id.in_(mes_archives),
                    Attestation.signe_le >= semaine,
                )
            ),
        )
    )
    a_verifier = db.scalar(
        select(func.count(Sequence.id))
        .join(Archive, Archive.id == Sequence.archive_id)
        .where(
            Archive.proprietaire_id == utilisateur.id, Archive.statut == "a_verifier"
        )
    )
    archives_a_verifier = db.scalar(
        select(func.count(Archive.id)).where(
            Archive.proprietaire_id == utilisateur.id, Archive.statut == "a_verifier"
        )
    )
    revenus = db.scalar(
        select(func.coalesce(func.sum(Licence.part_archiveur_millimes), 0))
        .join(Sequence, Sequence.id == Licence.sequence_id)
        .where(
            Sequence.archive_id.in_(mes_archives),
            Licence.statut == "active",
            Licence.cree_le >= debut_du_mois(maintenant),
        )
    )
    return Resume(
        secondes_archives=secondes(),
        secondes_archives_semaine=secondes(semaine),
        sequences_publiees=int(publiees or 0),
        sequences_publiees_semaine=int(publiees_semaine or 0),
        sequences_a_verifier=int(a_verifier or 0),
        archives_a_verifier=int(archives_a_verifier or 0),
        revenus_mois_millimes=int(revenus or 0),
    )


MOIS_FR = {
    1: "janvier",
    2: "février",
    3: "mars",
    4: "avril",
    5: "mai",
    6: "juin",
    7: "juillet",
    8: "août",
    9: "septembre",
    10: "octobre",
    11: "novembre",
    12: "décembre",
}


class LigneRevenu(BaseModel):
    id: uuid.UUID
    date: datetime
    sequence_id: uuid.UUID
    sequence_titre: str
    vignette_url: str | None = None
    usage: str
    prix_millimes: int
    part_archiveur_millimes: int
    part_eterna_millimes: int


class RevenusArchiveur(BaseModel):
    ce_mois_ci_millimes: int
    licences_vendues_mois: int
    prochain_virement_date: datetime
    prochain_virement_texte: str
    part_archiveur_pourcent: int = PART_ARCHIVEUR
    lignes: list[LigneRevenu]


def prochain_virement_info(maintenant: datetime) -> tuple[datetime, str]:
    if maintenant.month == 12:
        date_virement = maintenant.replace(
            year=maintenant.year + 1,
            month=1,
            day=1,
            hour=0,
            minute=0,
            second=0,
            microsecond=0,
        )
    else:
        date_virement = maintenant.replace(
            month=maintenant.month + 1,
            day=1,
            hour=0,
            minute=0,
            second=0,
            microsecond=0,
        )
    texte = f"1er {MOIS_FR[date_virement.month]}"
    return date_virement, texte


@router.get("/revenus", response_model=RevenusArchiveur)
def revenus(utilisateur: Archiveur, db: Base) -> RevenusArchiveur:
    """Revenus et détail des licences vendues pour l'archiveur connecté (C12)."""
    maintenant = maintenant_utc()
    debut_mois = debut_du_mois(maintenant)
    date_virement, texte_virement = prochain_virement_info(maintenant)

    mes_archives = select(Archive.id).where(Archive.proprietaire_id == utilisateur.id)

    # Récupérer les licences vendues pour les séquences de l'archiveur
    requete = (
        select(Licence, Sequence)
        .join(Sequence, Sequence.id == Licence.sequence_id)
        .where(
            Sequence.archive_id.in_(mes_archives),
            Licence.statut == "active",
        )
        .order_by(Licence.cree_le.desc())
    )
    resultats = db.execute(requete).all()

    lignes: list[LigneRevenu] = []
    ce_mois_ci = 0
    licences_mois = 0

    for licence, sequence in resultats:
        if licence.cree_le >= debut_mois:
            ce_mois_ci += licence.part_archiveur_millimes
            licences_mois += 1

        vignette = (
            stockage.lien_signe(sequence.cle_vignette)
            if sequence.cle_vignette
            else None
        )
        lignes.append(
            LigneRevenu(
                id=licence.id,
                date=licence.cree_le,
                sequence_id=sequence.id,
                sequence_titre=sequence.titre or "Sans titre",
                vignette_url=vignette,
                usage=licence.usage,
                prix_millimes=licence.prix_millimes,
                part_archiveur_millimes=licence.part_archiveur_millimes,
                part_eterna_millimes=licence.part_eterna_millimes,
            )
        )

    return RevenusArchiveur(
        ce_mois_ci_millimes=ce_mois_ci,
        licences_vendues_mois=licences_mois,
        prochain_virement_date=date_virement,
        prochain_virement_texte=texte_virement,
        part_archiveur_pourcent=PART_ARCHIVEUR,
        lignes=lignes,
    )


# --- C13 · Paramètres de l'archiveur ------------------------------------------------


class ParametresArchiveur(BaseModel):
    organisation: str | None
    representant: str
    email: str
    telephone: str | None
    # Seuls les 4 derniers chiffres du compte sortent de l'API.
    rib_fin: str | None
    frequence_virement: str
    archives_publiees: int
    # D3 : vérification du compte par l'équipe Eterna avant la première publication.
    statut_verification: str
    motif_verification: str | None
    document_envoye: bool


class MiseAJourVirements(BaseModel):
    model_config = ConfigDict(extra="forbid")

    rib: str | None = Field(default=None, max_length=40)
    # Exigé pour changer de RIB : une session volée ne suffit pas à détourner les virements.
    mot_de_passe: str | None = Field(default=None, max_length=128)
    frequence_virement: Literal["mensuel", "trimestriel"] | None = None


class ConfirmationRetrait(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mot_de_passe: str = Field(max_length=128)


def rib_normalise(brut: str) -> str:
    """RIB tunisien (20 chiffres) ou IBAN tunisien (TN + 22 chiffres), sans espaces."""
    texte = re.sub(r"[\s.-]", "", brut).upper()
    if re.fullmatch(r"\d{20}", texte) or re.fullmatch(r"TN\d{22}", texte):
        return texte
    raise HTTPException(
        422,
        "Saisissez un RIB de 20 chiffres ou un IBAN tunisien (TN suivi de 22 chiffres).",
    )


def _parametres(db: Session, u: Utilisateur) -> ParametresArchiveur:
    publiees = db.scalar(
        select(func.count(Archive.id)).where(
            Archive.proprietaire_id == u.id, Archive.statut == "publiee"
        )
    )
    return ParametresArchiveur(
        organisation=u.organisation,
        representant=u.nom,
        email=u.email,
        telephone=u.telephone,
        rib_fin=u.rib[-4:] if u.rib else None,
        frequence_virement=u.frequence_virement,
        archives_publiees=int(publiees or 0),
        statut_verification=u.statut_verification,
        motif_verification=u.motif_verification,
        document_envoye=bool(u.cle_document_verification),
    )


@router.get("/parametres", response_model=ParametresArchiveur)
def parametres(utilisateur: Archiveur, db: Base) -> ParametresArchiveur:
    """Organisation, signature, virements et archives publiées (C13)."""
    return _parametres(db, utilisateur)


def _prevenir_changement_rib(adresse: str, fin: str) -> None:
    try:
        courriel.envoyer(
            adresse,
            "Votre compte bancaire Eterna a changé",
            "Bonjour,\n\n"
            f"Vos virements Eterna iront désormais sur le compte se terminant par {fin}.\n\n"
            "Si vous n'êtes pas à l'origine de ce changement, changez votre mot de passe "
            "et écrivez à l'équipe Eterna tout de suite.\n\n— Eterna\n",
        )
    except courriel.EnvoiCourrielImpossible:
        logger.warning("Alerte de changement de RIB non envoyée.")


@router.patch("/parametres", response_model=ParametresArchiveur)
@limiter.limit("10/minute")
def modifier_virements(
    request: Request,
    corps: MiseAJourVirements,
    arriere_plan: BackgroundTasks,
    utilisateur: Archiveur,
    db: Base,
) -> ParametresArchiveur:
    """Compte bancaire et fréquence des virements ; le changement va au journal."""
    if corps.rib is not None:
        rib = rib_normalise(corps.rib)
        if not corps.mot_de_passe or not verifier_mot_de_passe(
            utilisateur.mot_de_passe_hash, corps.mot_de_passe
        ):
            raise HTTPException(
                400,
                "Le mot de passe est incorrect : il est demandé pour changer de compte "
                "bancaire. Inscrit avec Google ? Choisissez-en un avec « Mot de passe oublié ».",
            )
        utilisateur.rib = rib
        if courriel.configure():
            arriere_plan.add_task(_prevenir_changement_rib, utilisateur.email, rib[-4:])
    if corps.frequence_virement is not None:
        utilisateur.frequence_virement = corps.frequence_virement
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="archiveur.virements_modifies",
        objet=utilisateur,
        details={
            "rib_modifie": corps.rib is not None,
            "frequence": utilisateur.frequence_virement,
        },
    )
    db.commit()
    return _parametres(db, utilisateur)


@router.post("/retirer-tout")
@limiter.limit("5/hour")
def retirer_toutes_mes_archives(
    request: Request, corps: ConfirmationRetrait, utilisateur: Archiveur, db: Base
) -> dict:
    """« Retirer toutes mes archives » : plus rien n'est visible ni vendu.

    Les licences déjà vendues restent valables jusqu'à leur fin (maquette C13).
    """
    if not verifier_mot_de_passe(utilisateur.mot_de_passe_hash, corps.mot_de_passe):
        raise HTTPException(400, "Le mot de passe est incorrect.")
    archives = list(
        db.scalars(
            select(Archive).where(
                Archive.proprietaire_id == utilisateur.id,
                Archive.statut.in_(
                    ("publiee", "a_verifier", "en_preparation", "depose")
                ),
            )
        )
    )
    for archive in archives:
        archive.statut = "bloquee"
        for sequence in db.scalars(
            select(Sequence).where(
                Sequence.archive_id == archive.id, Sequence.statut == "publiee"
            )
        ):
            sequence.statut = "bloquee"
            sequence.motif_blocage = "Retirée par son archiveur."
        journal.ecrire(
            db,
            acteur=str(utilisateur.id),
            action="archive.retiree_par_archiveur",
            objet=archive,
        )
    db.commit()
    return {"archives_retirees": len(archives)}


TYPES_DOCUMENT = {"application/pdf", "image/jpeg", "image/png"}
TAILLE_MAX_DOCUMENT = 10 * 1024 * 1024


@router.post("/document", response_model=ParametresArchiveur)
@limiter.limit("10/hour")
def envoyer_document(
    request: Request,
    utilisateur: Archiveur,
    db: Base,
    document: Annotated[UploadFile, File()],
) -> ParametresArchiveur:
    """Statuts, preuve de droits ou pièce d'identité, pour la vérification du compte (D3).

    Rangé avec les originaux (jamais public) ; l'équipe le lit par un lien signé court.
    Un nouvel envoi remet le compte « à vérifier » s'il avait été refusé.
    """
    if document.content_type not in TYPES_DOCUMENT:
        raise HTTPException(415, "Envoyez un PDF, un JPEG ou un PNG.")
    contenu = document.file.read(TAILLE_MAX_DOCUMENT + 1)
    if len(contenu) > TAILLE_MAX_DOCUMENT:
        raise HTTPException(413, "Le document dépasse 10 Mo.")
    if not contenu:
        raise HTTPException(422, "Le document est vide.")
    # Le type annoncé par le navigateur peut mentir : on lit les premiers octets.
    if stockage.type_document(contenu) is None:
        raise HTTPException(415, "Envoyez un PDF, un JPEG ou un PNG.")
    ancien = utilisateur.cle_document_verification
    utilisateur.cle_document_verification = stockage.deposer_document(
        io.BytesIO(contenu), document.filename, prefixe="pieces/verification"
    )
    if ancien:
        stockage.supprimer_document(ancien)
    if utilisateur.statut_verification == "refuse":
        utilisateur.statut_verification, utilisateur.motif_verification = (
            "a_verifier",
            None,
        )
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="archiveur.document_envoye",
        objet=utilisateur,
    )
    db.commit()
    return _parametres(db, utilisateur)
