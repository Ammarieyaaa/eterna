"""Schémas Pydantic pour les licences, paiements et demandes éducation."""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

USAGES_VALIDES = ("documentaire", "education", "reseaux")
MOYENS_PAIEMENT_VALIDES = ("carte", "edinar", "flouci", "paypal")


class DemandeDevis(BaseModel):
    """Entrée de POST /licences/devis."""

    sequence_id: uuid.UUID
    usage: str = Field(description="documentaire | education | reseaux")

    @model_validator(mode="after")
    def valider_usage(self) -> DemandeDevis:
        if self.usage not in USAGES_VALIDES:
            raise ValueError(f"Usage invalide. Valeurs acceptées : {USAGES_VALIDES}")
        return self


class Devis(BaseModel):
    """Récapitulatif renvoyé par POST /licences/devis."""

    model_config = ConfigDict(from_attributes=True)

    sequence_id: str
    usage: str
    territoire: str
    debut: str
    fin: str | None
    prix_millimes: int
    part_archiveur_millimes: int
    part_eterna_millimes: int
    comprend: str
    paiement_simule: bool


class DemandeLicence(BaseModel):
    """Entrée de POST /licences."""

    sequence_id: uuid.UUID
    usage: str
    conditions_acceptees: bool

    @model_validator(mode="after")
    def valider(self) -> DemandeLicence:
        if self.usage not in USAGES_VALIDES:
            raise ValueError(f"Usage invalide. Valeurs acceptées : {USAGES_VALIDES}")
        return self


class DemandePaiement(BaseModel):
    """Entrée de POST /licences/{id}/paiement.

    Règle de sécurité : aucun champ numéro de carte, CVV ou date d'expiration
    n'est accepté. L'API refuse explicitement ces données.
    """

    moyen: str = Field(description="carte | edinar | flouci | paypal")

    # Champs de carte EXPLICITEMENT INTERDITS.
    # Si le client les envoie, la validation échoue avec 422.
    numero_carte: None = Field(
        default=None,
        exclude=True,
        description="Champ interdit : aucune donnée de carte n'est acceptée.",
    )
    cvv: None = Field(default=None, exclude=True)
    date_expiration: None = Field(default=None, exclude=True)

    @model_validator(mode="before")
    @classmethod
    def refuser_donnees_carte(cls, valeurs: dict) -> dict:
        """Refuse explicitement tout champ de données bancaires."""
        champs_interdits = {"numero_carte", "cvv", "date_expiration", "pan", "cvc"}
        trouves = champs_interdits & set(valeurs)
        if trouves:
            raise ValueError(
                f"Données bancaires refusées : {sorted(trouves)}. "
                "Aucune donnée de carte n'est transmise ni conservée."
            )
        return valeurs

    @model_validator(mode="after")
    def valider_moyen(self) -> DemandePaiement:
        if self.moyen not in MOYENS_PAIEMENT_VALIDES:
            raise ValueError(
                f"Moyen de paiement invalide. Valeurs acceptées : {MOYENS_PAIEMENT_VALIDES}"
            )
        return self


class LicencePublique(BaseModel):
    """Résumé d'une licence, visible par le créateur."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    numero: str
    sequence_id: uuid.UUID
    usage: str
    statut: str
    prix_millimes: int
    part_archiveur_millimes: int
    part_eterna_millimes: int
    territoire: str
    debut: datetime
    fin: datetime | None
    cree_le: datetime


class LicenceDetail(LicencePublique):
    """Détail d'une licence pour la confirmation (B6) : titre de la séquence et facture."""

    sequence_titre: str | None = None
    facture_numero: str | None = None
    archiveur: str | None = None
    # Licence éducation expirée ou qui finit dans 30 jours : nouvelle demande possible.
    renouvelable: bool = False
    # Image de la séquence (lien signé court), pour reconnaître la licence d'un coup d'œil.
    vignette: str | None = None


class FactureCreateur(BaseModel):
    """Facture vue par le créateur (B8)."""

    numero: str
    licence_id: uuid.UUID
    sequence_titre: str | None
    montant_millimes: int
    emise_le: datetime


class PaiementPublic(BaseModel):
    """Résumé d'un paiement simulé."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    moyen: str
    montant_millimes: int
    simule: bool


class FacturePublique(BaseModel):
    """Résumé d'une facture."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    numero: str
    montant_millimes: int
    emise_le: datetime


class LicenceAvecFacture(BaseModel):
    """Réponse complète après paiement."""

    licence: LicencePublique
    facture: FacturePublique


class DemandeEducationPublique(BaseModel):
    """Résumé d'une demande de licence éducation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    sequence_id: uuid.UUID
    etablissement: str
    statut_personne: str
    projet: str
    decision: str
    cree_le: datetime
    motif_refus: str | None = None
    sequence_titre: str | None = None


class DemandeEducationDetail(DemandeEducationPublique):
    """Détail d'une demande de licence éducation (B9) avec titre et justificatif."""

    sequence_titre: str | None = None
    nom_justificatif: str | None = None
    motif_refus: str | None = None
    decide_le: datetime | None = None
    licence_id: uuid.UUID | None = None
