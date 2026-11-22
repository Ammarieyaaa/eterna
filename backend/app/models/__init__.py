"""Modèles SQLAlchemy d'Eterna, partagés par l'API et le worker.

Importer ce paquet enregistre toutes les tables dans `Base.metadata` (utilisé par Alembic).
"""

from app.models.archives import Archive, TachePreparation
from app.models.base import Base
from app.models.comptes import JetonReinitialisation, Session, Utilisateur
from app.models.contact import MessageContact
from app.models.fiches_culturelles import FicheCulturelle
from app.models.journal import Journal
from app.models.licences import (
    DemandeEducation,
    Facture,
    Favori,
    Licence,
    Paiement,
    Virement,
)
from app.models.sequences import AccordPersonne, Segment, Sequence, SousTitre
from app.models.signalements import DemandeRetrait, Signalement
from app.models.signatures import Attestation

__all__ = [
    "AccordPersonne",
    "Archive",
    "Attestation",
    "Base",
    "DemandeEducation",
    "DemandeRetrait",
    "Facture",
    "FicheCulturelle",
    "Favori",
    "JetonReinitialisation",
    "Journal",
    "Licence",
    "MessageContact",
    "Paiement",
    "Segment",
    "Sequence",
    "Session",
    "Signalement",
    "SousTitre",
    "TachePreparation",
    "Utilisateur",
    "Virement",
]
