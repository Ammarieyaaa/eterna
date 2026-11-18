"""Routes licences : devis, création, paiement simulé, éducation, PDF.

Règle 11 : commission transparente — 70 % archiveur, 30 % Eterna — visible dans
chaque réponse. Règle de sécurité : aucune donnée bancaire n'est acceptée ni conservée.
"""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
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
    LicenceAvecFacture,
    LicenceDetail,
    LicencePublique,
)
from app.services import licences as svc_licences
from app.services import stockage

router = APIRouter(prefix="/licences", tags=["licences"])

# Taille maximale du justificatif éducation : 10 Mo.
TAILLE_MAX_JUSTIFICATIF = 10 * 1024 * 1024
TYPES_ACCEPTES_JUSTIFICATIF = {"application/pdf", "image/jpeg", "image/png"}


# ---------------------------------------------------------------------------
# Devis (sans authentification requise — information publique)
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
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc


# ---------------------------------------------------------------------------
# Demande de licence éducation (multipart)
# ---------------------------------------------------------------------------


@router.post(
    "/education",
    response_model=DemandeEducationPublique,
    status_code=status.HTTP_201_CREATED,
    summary="Demander une licence éducation / recherche",
)
def demander_licence_education(
    sequence_id: uuid.UUID = Form(...),
    etablissement: str = Form(..., max_length=300),
    statut_personne: str = Form(..., max_length=50),
    projet: str = Form(...),
    justificatif: UploadFile | None = File(default=None),
    utilisateur: Utilisateur = Depends(exiger_role("createur", "admin")),
    db: Session = Depends(get_db),
) -> DemandeEducation:
    """Enregistre une demande éducation avec justificatif optionnel (PDF/JPG/PNG ≤ 10 Mo).

    La décision est prise par l'administration (D2). La séquence reste accessible
    pendant l'instruction.
    """
    cle_justificatif: str | None = None

    if justificatif is not None:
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
        import io

        cle = f"justificatifs/{utilisateur.id}/{sequence_id}/{justificatif.filename}"
        stockage.deposer_derive(io.BytesIO(contenu), cle)
        cle_justificatif = cle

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


@router.get(
    "",
    response_model=list[LicencePublique],
    summary="Lister ses licences",
)
def lister_licences(
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> list[Licence]:
    """Liste les licences du créateur connecté, triées par date décroissante."""
    return list(
        db.scalars(
            select(Licence)
            .where(Licence.createur_id == utilisateur.id)
            .order_by(Licence.cree_le.desc())
        )
    )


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
    """Renvoie la licence si elle appartient à l'utilisateur connecté.

    Avec le titre de la séquence et le numéro de facture (confirmation B6).
    """
    from app.models.sequences import Sequence

    licence = db.scalar(select(Licence).where(Licence.id == licence_id))
    if licence is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Licence introuvable."
        )
    if licence.createur_id != utilisateur.id and utilisateur.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Accès interdit."
        )
    sequence = db.get(Sequence, licence.sequence_id)
    facture = db.scalar(
        select(Facture)
        .where(Facture.licence_id == licence.id)
        .order_by(Facture.emise_le.desc())
    )
    return LicenceDetail.model_validate(licence).model_copy(
        update={
            "sequence_titre": sequence.titre if sequence else None,
            "facture_numero": facture.numero if facture else None,
        }
    )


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
