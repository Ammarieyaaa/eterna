"""Schémas Pydantic pour les comptes utilisateurs et l'authentification."""

import uuid
from datetime import datetime
from typing import Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)


class Inscription(BaseModel):
    """Demande d'inscription. Pas d'inscription publique pour le rôle admin."""

    email: EmailStr
    mot_de_passe: str = Field(
        min_length=8, max_length=128, description="Mot de passe robuste"
    )
    nom: str = Field(min_length=1, max_length=200)
    role: str = Field(description="createur ou archiveur")
    conditions_acceptees: bool = Field(
        description="Acceptation obligatoire des conditions"
    )
    organisation: str | None = Field(default=None, max_length=200)
    telephone: str | None = Field(default=None, max_length=30)
    garantit_droits: bool | None = Field(
        default=False,
        description="Obligatoire pour les archiveurs : certifie détenir les droits",
    )

    @field_validator("conditions_acceptees")
    @classmethod
    def valider_conditions(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Vous devez accepter les conditions d'utilisation")
        return v

    @field_validator("role")
    @classmethod
    def valider_role(cls, v: str) -> str:
        r = v.strip().lower()
        if r not in ("createur", "archiveur"):
            raise ValueError(
                "Le rôle doit être 'createur' ou 'archiveur'. L'inscription admin est restreinte."
            )
        return r

    @model_validator(mode="after")
    def valider_archiveur(self) -> Self:
        if self.role == "archiveur":
            if not self.organisation or not self.organisation.strip():
                raise ValueError(
                    "L'organisation est obligatoire pour un compte archiveur"
                )
            if not self.telephone or not self.telephone.strip():
                raise ValueError(
                    "Le numéro de téléphone est obligatoire pour un compte archiveur"
                )
            if not self.garantit_droits:
                raise ValueError(
                    "L'archiveur doit garantir détenir les droits de ses archives"
                )
        return self


class InscriptionGoogle(BaseModel):
    """Fin d'inscription après Google : rôle, conditions et informations d'archiveur.

    L'adresse vient de Google (vérifiée) ; les conditions sont acceptées par la personne
    elle-même, jamais à sa place. Mêmes règles que l'inscription par mot de passe.
    """

    jeton: str = Field(min_length=20, max_length=100)
    nom: str = Field(min_length=1, max_length=200)
    role: str
    conditions_acceptees: bool
    organisation: str | None = Field(default=None, max_length=200)
    telephone: str | None = Field(default=None, max_length=30)
    garantit_droits: bool | None = False

    @field_validator("conditions_acceptees")
    @classmethod
    def valider_conditions(cls, v: bool) -> bool:
        return Inscription.valider_conditions(v)

    @field_validator("role")
    @classmethod
    def valider_role(cls, v: str) -> str:
        return Inscription.valider_role(v)

    @model_validator(mode="after")
    def valider_archiveur(self) -> Self:
        return Inscription.valider_archiveur(self)


class Connexion(BaseModel):
    """Demande de connexion avec email et mot de passe."""

    email: EmailStr
    mot_de_passe: str = Field(max_length=128)
    rester_connecte: bool = False


class UtilisateurPublic(BaseModel):
    """Informations publiques d'un utilisateur. Aucun hash ni mot de passe exposé."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    nom: str
    role: str
    organisation: str | None = None
    telephone: str | None = None
    preferences: dict[str, bool] = {}
    statut_verification: str = "verifie"
    cree_le: datetime
    # Équipe Eterna : le code de sécurité reste à entrer pour cette session (A4).
    code_requis: bool = False


NOTIFICATIONS = Literal[
    "licences",
    "demandes",
    "ventes",
    "verification",
    "nouveautes",
]


class MiseAJourUtilisateur(BaseModel):
    """Modification du profil par l'utilisateur connecté."""

    nom: str | None = Field(default=None, max_length=200)
    organisation: str | None = Field(default=None, max_length=200)
    telephone: str | None = Field(default=None, max_length=30)
    # Notifications par e-mail (B10, C13) : seulement les clés connues.
    preferences: dict[NOTIFICATIONS, bool] | None = None
