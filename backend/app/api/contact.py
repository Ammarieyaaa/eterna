"""« Nous écrire » (pied de page) : un message à l'équipe Eterna, lu et traité en D1.

Aucun compte n'est nécessaire. Aucun e-mail n'est envoyé automatiquement : un membre de
l'équipe lit le message dans son espace et répond lui-même à l'adresse indiquée.
"""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import exiger_role
from app.models import MessageContact, Utilisateur
from app.models.base import maintenant_utc
from app.services import journal

router = APIRouter(tags=["contact"])
Admin = Annotated[Utilisateur, Depends(exiger_role("admin"))]
Base = Annotated[Session, Depends(get_db)]


class NouveauMessage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    nom: str = Field(min_length=1, max_length=200)
    email: EmailStr
    sujet: Literal["question", "archives", "droits", "presse", "autre"] = "question"
    message: str = Field(min_length=10, max_length=5000)


def _ligne(m: MessageContact) -> dict:
    return {
        "id": str(m.id),
        "nom": m.nom,
        "email": m.email,
        "sujet": m.sujet,
        "message": m.message,
        "statut": m.statut,
        "cree_le": m.cree_le,
        "traite_le": m.traite_le,
    }


@router.post("/contact", status_code=status.HTTP_201_CREATED)
@limiter.limit("5/hour")
def ecrire(request: Request, corps: NouveauMessage, db: Base) -> dict:
    """Enregistre le message ; l'équipe le voit dans son tableau de bord (D1)."""
    message = MessageContact(
        nom=corps.nom.strip(),
        email=str(corps.email),
        sujet=corps.sujet,
        message=corps.message.strip(),
    )
    db.add(message)
    db.commit()
    return {"id": str(message.id), "statut": message.statut}


@router.get("/admin/messages")
def lister(admin: Admin, db: Base) -> list[dict]:
    """Messages reçus, les nouveaux d'abord."""
    messages = db.scalars(
        select(MessageContact).order_by(
            (MessageContact.statut == "nouveau").desc(), MessageContact.cree_le.desc()
        )
    )
    return [_ligne(m) for m in messages]


@router.post("/admin/messages/{message_id}/traite")
def marquer_traite(message_id: uuid.UUID, admin: Admin, db: Base) -> dict:
    """Le message a reçu une réponse : la décision est inscrite au journal (règle 12)."""
    message = db.get(MessageContact, message_id)
    if message is None:
        raise HTTPException(404, "Ce message est introuvable.")
    if message.statut != "traite":
        message.statut, message.traite_par, message.traite_le = (
            "traite",
            admin.id,
            maintenant_utc(),
        )
        journal.ecrire(db, acteur=str(admin.id), action="contact.traite", objet=message)
        db.commit()
    return _ligne(message)
