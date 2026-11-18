"""Schémas des archives (dépôt C3, liste C2, préparation C4)."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ArchiveResume(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    titre: str
    annee: int | None
    lieu: str | None
    langues: list[str]
    description: str | None
    statut: str
    duree_s: float | None
    empreinte_sha256: str
    options_ia: dict
    droits_detenus: bool
    accord_personnes: bool
    cree_le: datetime


class EtapePreparation(BaseModel):
    etape: str
    libelle: str
    statut: str
    progression: int
    message: str | None


class Preparation(BaseModel):
    archive_id: uuid.UUID
    statut_archive: str
    progression: int
    etapes: list[EtapePreparation]
