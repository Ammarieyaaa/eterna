"""Routes publiques de retrait et de signalement (P-11, écran B11).

Une personne filmée n'a pas besoin de compte pour demander le retrait d'une séquence.
Règle 10 : la séquence est bloquée tout de suite ; l'équipe décide ensuite (P-13).
"""

import uuid
from typing import Annotated, Literal

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.limiter import limiter
from app.models import Archive, Sequence
from app.models.signalements import DEMANDEURS_RETRAIT
from app.services import retraits, stockage

router = APIRouter(prefix="/sequences", tags=["retraits"])

TAILLE_MAX_PIECE = 10 * 1024 * 1024
TYPES_PIECE = {"application/pdf", "image/jpeg", "image/png"}


def _sequence_publique(db: Session, sequence_id: uuid.UUID) -> Sequence:
    """Séquence d'une archive publiée (visible, ou déjà bloquée par un retrait). Sinon 404."""
    sequence = db.get(Sequence, sequence_id)
    archive = db.get(Archive, sequence.archive_id) if sequence else None
    if sequence is None or archive is None or archive.statut != "publiee":
        raise HTTPException(404, "Cette séquence est introuvable.")
    return sequence


class ReponseRetrait(BaseModel):
    id: uuid.UUID
    statut: str
    message: str


@router.post(
    "/{sequence_id}/retrait",
    response_model=ReponseRetrait,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("5/hour")
def demander_retrait(
    request: Request,
    sequence_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    qui: Annotated[str, Form(description="personne, proche ou mandataire")],
    message: Annotated[str, Form(min_length=1, max_length=5000)],
    certifie: Annotated[bool, Form()],
    moment: Annotated[str | None, Form(max_length=100)] = None,
    piece_identite: Annotated[UploadFile | None, File()] = None,
) -> ReponseRetrait:
    """Demande de retrait : séquence bloquée, licences suspendues, journal."""
    if qui not in DEMANDEURS_RETRAIT:
        raise HTTPException(
            422,
            "Indiquez qui fait la demande : la personne filmée, un proche ou un mandataire.",
        )
    if not certifie:
        raise HTTPException(422, "Cochez « Je certifie l'exactitude de ma demande ».")
    sequence = _sequence_publique(db, sequence_id)

    cle_piece = None
    if piece_identite is not None and piece_identite.filename:
        if piece_identite.content_type not in TYPES_PIECE:
            raise HTTPException(
                415, "La pièce d'identité doit être un PDF, un JPG ou un PNG."
            )
        contenu = piece_identite.file.read(TAILLE_MAX_PIECE + 1)
        if len(contenu) > TAILLE_MAX_PIECE:
            raise HTTPException(413, "La pièce d'identité ne peut pas dépasser 10 Mo.")
        if stockage.type_document(contenu) is None:
            raise HTTPException(
                415, "La pièce d'identité doit être un PDF, un JPG ou un PNG."
            )
        import io

        cle_piece = stockage.deposer_document(
            io.BytesIO(contenu), piece_identite.filename, f"pieces/{sequence.id}"
        )

    demande = retraits.demander_retrait(
        db,
        sequence,
        qui=qui,
        moment=moment.strip() if moment else None,
        message=message.strip(),
        cle_piece=cle_piece,
    )
    db.commit()
    return ReponseRetrait(
        id=demande.id,
        statut=demande.statut,
        message=(
            "Votre demande est enregistrée. La séquence n'est plus visible dès maintenant. "
            "L'équipe Eterna l'examine et vous répond."
        ),
    )


class DemandeSignalement(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Literal["sous_titres", "usage_non_autorise", "autre"]
    message: str = Field(min_length=1, max_length=5000)


@router.post("/{sequence_id}/signalement", status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
def signaler(
    request: Request,
    sequence_id: uuid.UUID,
    corps: DemandeSignalement,
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Signalement (erreur de sous-titres, usage non autorisé, autre). Ne bloque rien."""
    sequence = _sequence_publique(db, sequence_id)
    signalement = retraits.signaler(
        db, sequence, corps.type, corps.message.strip(), None
    )
    db.commit()
    return {"id": str(signalement.id), "statut": signalement.statut}
