"""Routes licences : devis, création, paiement simulé, éducation, PDF.

Règle 11 : commission transparente (80 % archiveur, 20 % Eterna), visible dans
chaque réponse. Règle de sécurité : aucune donnée bancaire n'est acceptée ni conservée.
"""

from __future__ import annotations

import io
import uuid
from typing import Annotated

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    Header,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import exiger_role, utilisateur_courant
from app.models import Utilisateur
from app.models.licences import DemandeEducation, Facture, Licence
from app.schemas.licences import (
    DemandeDevis,
    DemandeEducationDetail,
    DemandeEducationPublique,
    DemandeLicence,
    DemandePaiement,
    Devis,
    FactureCreateur,
    LicenceAvecFacture,
    LicenceDetail,
    LicencePublique,
)
from app.services import flouci, stockage
from app.services import licences as svc_licences

router = APIRouter(prefix="/licences", tags=["licences"])

# Taille maximale du justificatif éducation : 10 Mo.
TAILLE_MAX_JUSTIFICATIF = 10 * 1024 * 1024
# Type accepté → (extension stockée, premiers octets attendus).
TYPES_ACCEPTES_JUSTIFICATIF = {
    "application/pdf": (".pdf", b"%PDF"),
    "image/jpeg": (".jpg", b"\xff\xd8\xff"),
    "image/png": (".png", b"\x89PNG"),
}


# ---------------------------------------------------------------------------
# Devis (sans authentification : information publique)
# ---------------------------------------------------------------------------


@router.post(
    "/devis",
    response_model=Devis,
    summary="Calculer un devis de licence",
)
def calculer_devis(
    corps: DemandeDevis,
    db: Session = Depends(get_db),
) -> dict:
    """Renvoie le récapitulatif complet sans rien créer en base.

    Visible par tous : prix, durée, territoire, part archiveur et part Eterna.
    """
    try:
        return svc_licences.etablir_devis(db, corps.sequence_id, corps.usage)
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except svc_licences.EducationFermee as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc


# ---------------------------------------------------------------------------
# Création d'une licence
# ---------------------------------------------------------------------------


@router.post(
    "",
    response_model=LicencePublique,
    status_code=status.HTTP_201_CREATED,
    summary="Demander une licence",
)
def creer_licence(
    corps: DemandeLicence,
    utilisateur: Utilisateur = Depends(exiger_role("createur", "admin")),
    db: Session = Depends(get_db),
) -> Licence:
    """Crée une licence `en_attente_paiement` ou `en_attente_justificatif` (éducation)."""
    try:
        return svc_licences.creer_licence(
            db,
            utilisateur,
            corps.sequence_id,
            corps.usage,
            corps.conditions_acceptees,
        )
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except svc_licences.EducationFermee as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc


# ---------------------------------------------------------------------------
# Paiement simulé
# ---------------------------------------------------------------------------


@router.post(
    "/{licence_id}/paiement",
    response_model=LicenceAvecFacture,
    summary="Payer une licence (simulé)",
)
def payer_licence(
    licence_id: uuid.UUID,
    corps: DemandePaiement,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> dict:
    """Paiement simulé : aucune donnée bancaire n'est transmise ni conservée.

    L'API refuse tout champ numéro de carte, CVV ou date d'expiration (422).
    """
    if flouci.configure() and not settings.flouci_mode_test:
        # Paiement réel branché : sans ce refus, cet appel donnerait la licence gratuite.
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Le paiement simulé est désactivé : payez avec Flouci.",
        )
    try:
        licence, facture = svc_licences.payer_licence(
            db, utilisateur, licence_id, corps.moyen
        )
        return {"licence": licence, "facture": facture}
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
    except PermissionError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)
        ) from exc
    except svc_licences.SequenceIndisponible as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=str(exc)
        ) from exc
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc


# ---------------------------------------------------------------------------
# Paiement Flouci (réel : environnement développeur ou production selon les clés)
# ---------------------------------------------------------------------------


class ConfirmationFlouci(BaseModel):
    payment_id: str = Field(min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")


def _erreurs_paiement(exc: Exception) -> HTTPException:
    if isinstance(exc, LookupError):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(exc))
    if isinstance(exc, PermissionError):
        return HTTPException(status.HTTP_403_FORBIDDEN, str(exc))
    if isinstance(exc, svc_licences.SequenceIndisponible):
        return HTTPException(status.HTTP_409_CONFLICT, str(exc))
    if isinstance(exc, svc_licences.PaiementRefuse):
        return HTTPException(status.HTTP_402_PAYMENT_REQUIRED, str(exc))
    if isinstance(exc, flouci.FlouciIndisponible):
        return HTTPException(
            status.HTTP_502_BAD_GATEWAY, f"{exc} Aucun montant n'a été débité."
        )
    return HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))


@router.post(
    "/{licence_id}/paiement/flouci",
    summary="Créer le paiement Flouci et obtenir le lien de sa page de paiement",
)
def demarrer_paiement_flouci(
    licence_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> dict:
    """Sans clés Flouci (FLOUCI_*), 503 : l'interface garde alors le paiement simulé."""
    if not flouci.configure():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Le paiement Flouci n'est pas configuré.",
        )
    try:
        cree = svc_licences.demarrer_paiement_flouci(db, utilisateur, licence_id)
    except (
        LookupError,
        PermissionError,
        ValueError,
        svc_licences.SequenceIndisponible,
        flouci.FlouciIndisponible,
    ) as exc:
        raise _erreurs_paiement(exc) from exc
    return {"payment_id": cree.payment_id, "lien": cree.lien}


@router.post(
    "/{licence_id}/paiement/flouci/confirmation",
    response_model=LicenceAvecFacture,
    summary="Confirmer un paiement Flouci au retour de sa page de paiement",
)
def confirmer_paiement_flouci(
    licence_id: uuid.UUID,
    corps: ConfirmationFlouci,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> dict:
    """Vérifie auprès de Flouci (jamais d'après l'adresse de retour seule)."""
    licence = db.get(Licence, licence_id)
    if licence is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Licence introuvable.")
    if licence.createur_id != utilisateur.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès interdit.")
    try:
        licence, facture = svc_licences.confirmer_paiement_flouci(
            db, corps.payment_id, licence_id=licence_id, acteur=str(utilisateur.id)
        )
    except svc_licences.PaiementEnCours as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    except (
        LookupError,
        ValueError,
        svc_licences.PaiementRefuse,
        flouci.FlouciIndisponible,
    ) as exc:
        raise _erreurs_paiement(exc) from exc
    return {"licence": licence, "facture": facture}


routeur_paiements = APIRouter(prefix="/paiements", tags=["licences"])


@routeur_paiements.get("/flouci", summary="Le paiement Flouci est-il branché ?")
def flouci_actif() -> dict:
    """Vrai si les clés Flouci sont configurées (sinon l'interface simule le paiement).

    `test` : clés de l'environnement de test Flouci, aucune somme réelle n'est prélevée.
    """
    return {"actif": flouci.configure(), "test": settings.flouci_mode_test}


@routeur_paiements.get(
    "/flouci/webhook",
    summary="Notification signée de Flouci (webhook version 1)",
)
def webhook_flouci(
    payment_id: str,
    success: str,
    signature: Annotated[str | None, Header(alias="X-Flouci-Signature")] = None,
    db: Session = Depends(get_db),
) -> dict:
    """Signature vérifiée, puis paiement confirmé par `verify_payment` (idempotent)."""
    if not flouci.signature_webhook_valide(payment_id, success, signature):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Signature Flouci invalide.")
    if success != "True":
        return {"recu": True}
    try:
        svc_licences.confirmer_paiement_flouci(db, payment_id)
    except svc_licences.PaiementEnCours:
        return {"recu": True}
    except (
        LookupError,
        ValueError,
        svc_licences.PaiementRefuse,
        flouci.FlouciIndisponible,
    ) as exc:
        # 2xx quand même : Flouci réessaierait sans fin ; l'écart reste visible au journal.
        return {"recu": True, "erreur": str(exc)}
    return {"recu": True}


# ---------------------------------------------------------------------------
# Demande de licence éducation (multipart)
# ---------------------------------------------------------------------------


@router.post(
    "/education",
    response_model=DemandeEducationPublique,
    status_code=status.HTTP_201_CREATED,
    summary="Demander une licence éducation / recherche",
)
@limiter.limit("10/hour")
def demander_licence_education(
    request: Request,
    sequence_id: uuid.UUID = Form(...),
    etablissement: str = Form(..., max_length=300),
    statut_personne: str = Form(..., max_length=50),
    projet: str = Form(..., max_length=5000),
    justificatif: UploadFile | None = File(default=None),
    utilisateur: Utilisateur = Depends(exiger_role("createur", "admin")),
    db: Session = Depends(get_db),
) -> DemandeEducation:
    """Enregistre une demande éducation avec justificatif optionnel (PDF/JPG/PNG ≤ 10 Mo).

    La décision est prise par l'administration (D2). La séquence reste accessible
    pendant l'instruction.
    """
    # Règles 1 et 10 : rien n'est envoyé au stockage pour une séquence invisible.
    sequence = svc_licences.sequence_visible(db, sequence_id)
    if sequence is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Séquence introuvable ou non publiée.",
        )
    if not svc_licences.education_ouverte(db, sequence):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=svc_licences.EDUCATION_FERMEE
        )

    cle_justificatif: str | None = None
    if justificatif is not None and justificatif.filename:
        if justificatif.content_type not in TYPES_ACCEPTES_JUSTIFICATIF:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Le justificatif doit être un PDF, JPG ou PNG.",
            )
        contenu = justificatif.file.read(TAILLE_MAX_JUSTIFICATIF + 1)
        if len(contenu) > TAILLE_MAX_JUSTIFICATIF:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Le justificatif ne peut pas dépasser 10 Mo.",
            )
        extension, signature = TYPES_ACCEPTES_JUSTIFICATIF[justificatif.content_type]
        # Le type annoncé par le navigateur peut mentir : on lit les premiers octets.
        if not contenu.startswith(signature):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="Le justificatif doit être un PDF, JPG ou PNG.",
            )
        # Pièce justificative : gardée intacte avec les originaux (écriture unique),
        # sous un nom généré par le serveur. Le nom envoyé n'est jamais utilisé.
        cle_justificatif = stockage.deposer_document(
            io.BytesIO(contenu),
            f"justificatif{extension}",
            f"justificatifs/{utilisateur.id}",
        )

    try:
        return svc_licences.creer_demande_education(
            db,
            utilisateur,
            sequence_id,
            etablissement,
            statut_personne,
            projet,
            cle_justificatif,
        )
    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc


@router.get(
    "/education",
    response_model=list[DemandeEducationDetail],
    summary="Lister ses demandes de licence éducation",
)
def lister_demandes_education(
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> list[DemandeEducationDetail]:
    """Liste les demandes de licence éducation du créateur connecté."""
    from app.models.sequences import Sequence

    demandes = list(
        db.scalars(
            select(DemandeEducation)
            .where(DemandeEducation.createur_id == utilisateur.id)
            .order_by(DemandeEducation.cree_le.desc())
        )
    )
    resultats = []
    for d in demandes:
        sequence = db.scalar(select(Sequence).where(Sequence.id == d.sequence_id))
        nom_justificatif = (
            d.cle_justificatif.rsplit("/", 1)[-1] if d.cle_justificatif else None
        )
        licence = db.scalar(
            select(Licence).where(
                Licence.sequence_id == d.sequence_id,
                Licence.createur_id == d.createur_id,
                Licence.usage == "education",
            )
        )
        detail = DemandeEducationDetail.model_validate(d).model_copy(
            update={
                "sequence_titre": sequence.titre if sequence else None,
                "nom_justificatif": nom_justificatif,
                "licence_id": licence.id if licence else None,
            }
        )
        resultats.append(detail)
    return resultats


@router.get(
    "/education/{demande_id}",
    response_model=DemandeEducationDetail,
    summary="Détail d'une demande de licence éducation (B9)",
)
def detail_demande_education(
    demande_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> DemandeEducationDetail:
    """Renvoie la demande éducation si elle appartient à l'utilisateur connecté ou admin."""
    from app.models.sequences import Sequence

    demande = db.scalar(
        select(DemandeEducation).where(DemandeEducation.id == demande_id)
    )
    if demande is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Demande introuvable."
        )
    if demande.createur_id != utilisateur.id and utilisateur.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Accès interdit."
        )

    sequence = db.scalar(select(Sequence).where(Sequence.id == demande.sequence_id))
    nom_justificatif = (
        demande.cle_justificatif.rsplit("/", 1)[-1]
        if demande.cle_justificatif
        else None
    )
    licence = db.scalar(
        select(Licence).where(
            Licence.sequence_id == demande.sequence_id,
            Licence.createur_id == demande.createur_id,
            Licence.usage == "education",
        )
    )
    return DemandeEducationDetail.model_validate(demande).model_copy(
        update={
            "sequence_titre": sequence.titre if sequence else None,
            "nom_justificatif": nom_justificatif,
            "licence_id": licence.id if licence else None,
        }
    )


# ---------------------------------------------------------------------------
# Consultation
# ---------------------------------------------------------------------------


def _detail(db: Session, licence: Licence) -> LicenceDetail:
    """Licence avec le titre de la séquence, son archiveur et le numéro de facture."""
    from app.models import Archive
    from app.models.sequences import Sequence

    sequence = db.get(Sequence, licence.sequence_id)
    archive = db.get(Archive, sequence.archive_id) if sequence else None
    proprietaire = db.get(Utilisateur, archive.proprietaire_id) if archive else None
    facture = db.scalar(
        select(Facture)
        .where(Facture.licence_id == licence.id)
        .order_by(Facture.emise_le.desc())
    )
    return LicenceDetail.model_validate(licence).model_copy(
        update={
            "sequence_titre": sequence.titre if sequence else None,
            "facture_numero": facture.numero if facture else None,
            "archiveur": (proprietaire.organisation or proprietaire.nom)
            if proprietaire
            else None,
            "renouvelable": svc_licences.renouvelable(licence),
            "vignette": stockage.lien_signe(sequence.cle_vignette)
            if sequence
            else None,
        }
    )


@router.get(
    "",
    response_model=list[LicenceDetail],
    summary="Lister ses licences",
)
def lister_licences(
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> list[LicenceDetail]:
    """Licences du créateur connecté, les plus récentes d'abord (B8)."""
    if svc_licences.marquer_expirees(db, utilisateur.id):
        db.commit()
    licences = db.scalars(
        select(Licence)
        .where(Licence.createur_id == utilisateur.id)
        .order_by(Licence.cree_le.desc())
    )
    return [_detail(db, licence) for licence in licences]


@router.get(
    "/{licence_id}",
    response_model=LicenceDetail,
    summary="Détail d'une licence",
)
def detail_licence(
    licence_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> LicenceDetail:
    """Renvoie la licence si elle appartient à l'utilisateur connecté (B6)."""
    licence = db.scalar(select(Licence).where(Licence.id == licence_id))
    if licence is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Licence introuvable."
        )
    if licence.createur_id != utilisateur.id and utilisateur.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Accès interdit."
        )
    if svc_licences.marquer_expirees(db, licence.createur_id):
        db.commit()
        db.refresh(licence)
    return _detail(db, licence)


# ---------------------------------------------------------------------------
# Factures (B8)
# ---------------------------------------------------------------------------

routeur_factures = APIRouter(prefix="/factures", tags=["licences"])


@routeur_factures.get(
    "", response_model=list[FactureCreateur], summary="Lister ses factures"
)
def lister_factures(
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> list[FactureCreateur]:
    """Factures des licences du créateur connecté, les plus récentes d'abord."""
    from app.models.sequences import Sequence

    lignes = db.execute(
        select(Facture, Licence, Sequence.titre)
        .join(Licence, Licence.id == Facture.licence_id)
        .join(Sequence, Sequence.id == Licence.sequence_id)
        .where(Licence.createur_id == utilisateur.id)
        .order_by(Facture.emise_le.desc())
    ).all()
    return [
        FactureCreateur(
            numero=facture.numero,
            licence_id=licence.id,
            sequence_titre=titre,
            montant_millimes=facture.montant_millimes,
            emise_le=facture.emise_le,
        )
        for facture, licence, titre in lignes
    ]


# ---------------------------------------------------------------------------
# Documents PDF
# ---------------------------------------------------------------------------


@router.get(
    "/{licence_id}/attestation.pdf",
    summary="Télécharger l'attestation de licence en PDF",
)
def attestation_pdf(
    licence_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> Response:
    """Génère et renvoie l'attestation de licence au format PDF."""
    from app.models.sequences import Sequence
    from app.services.pdf import REPORTLAB_DISPONIBLE, generer_attestation

    if not REPORTLAB_DISPONIBLE:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La génération de PDF n'est pas disponible (reportlab manquant).",
        )

    licence = db.scalar(select(Licence).where(Licence.id == licence_id))
    if licence is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Licence introuvable."
        )
    if licence.createur_id != utilisateur.id and utilisateur.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Accès interdit."
        )

    sequence = db.scalar(select(Sequence).where(Sequence.id == licence.sequence_id))
    octets = generer_attestation(
        numero_licence=licence.numero,
        usage=licence.usage,
        territoire=licence.territoire,
        debut=licence.debut,
        fin=licence.fin,
        prix_millimes=licence.prix_millimes,
        part_archiveur_millimes=licence.part_archiveur_millimes,
        part_eterna_millimes=licence.part_eterna_millimes,
        sequence_titre=sequence.titre if sequence else None,
        createur_nom=utilisateur.nom,
    )
    return Response(
        content=octets,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="attestation-{licence.numero}.pdf"'
        },
    )


@router.get(
    "/{licence_id}/facture.pdf",
    summary="Télécharger la facture en PDF",
)
def facture_pdf(
    licence_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> Response:
    """Génère et renvoie la facture au format PDF."""
    from app.services.pdf import REPORTLAB_DISPONIBLE, generer_facture

    if not REPORTLAB_DISPONIBLE:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="La génération de PDF n'est pas disponible (reportlab manquant).",
        )

    licence = db.scalar(select(Licence).where(Licence.id == licence_id))
    if licence is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Licence introuvable."
        )
    if licence.createur_id != utilisateur.id and utilisateur.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Accès interdit."
        )

    facture = db.scalar(select(Facture).where(Facture.licence_id == licence_id))
    if facture is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Facture introuvable. La licence n'a peut-être pas encore été payée.",
        )

    octets = generer_facture(
        numero_facture=facture.numero,
        numero_licence=licence.numero,
        moyen="(simulé)",
        montant_millimes=facture.montant_millimes,
        part_archiveur_millimes=licence.part_archiveur_millimes,
        part_eterna_millimes=licence.part_eterna_millimes,
        createur_nom=utilisateur.nom,
        emise_le=facture.emise_le,
    )
    return Response(
        content=octets,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="facture-{facture.numero}.pdf"'
        },
    )
