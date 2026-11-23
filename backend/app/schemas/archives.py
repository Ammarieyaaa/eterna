"""Schémas des archives (dépôt C3, liste C2, préparation C4)."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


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
    education_gratuite: bool = True
    cree_le: datetime
    licences_vendues: int = 0
    revenus_millimes: int = 0
    motif_blocage: str | None = None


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


class DemandeValidation(BaseModel):
    etapes: list[str] = Field(min_length=1)


class DemandeFusion(BaseModel):
    ids: list[uuid.UUID] = Field(min_length=2, max_length=2)


class DemandeSignature(BaseModel):
    certifie: bool
    nom_complet: str = Field(max_length=200)
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
