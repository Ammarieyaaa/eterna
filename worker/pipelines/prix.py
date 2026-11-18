"""Pipeline P-05 — Proposition de prix par l'IA.

Formule transparente :
  - Base : 60 DT (60 000 millimes)
  - Facteur durée : < 30 s → ×0,7 | 30-60 s → ×1,0 | > 60 s → ×1,3
  - Facteur époque : avant 1960 → ×1,4 | 1960-1980 → ×1,2 | 1980-2000 → ×1,0 | après → ×0,9
  - Facteur concurrence : 0 proche → ×1,0 | 1-5 → ×0,9 | > 5 → ×0,8
  - Réseaux = 45 % du documentaire, arrondi au dinar
  - Éducation = 0 (toujours gratuit)
  - Fourchette ± 20 %, arrondie au dinar
  - Tous les montants en millimes (1 DT = 1 000 millimes)

La proposition est stockée dans sequence.validations["prix_ia"] — l'archiveur
valide ou modifie le prix à l'écran C9 avant toute publication.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from sqlalchemy import func, select
from sqlalchemy.orm import Session

# ─── Constantes ────────────────────────────────────────────────────────────────

PRIX_BASE_MILLIMES = 60_000  # 60 DT

# Facteurs durée (secondes)
SEUIL_DUREE_COURTE = 30
SEUIL_DUREE_LONGUE = 60
FACTEUR_DUREE_COURTE = 0.7
FACTEUR_DUREE_NORMALE = 1.0
FACTEUR_DUREE_LONGUE = 1.3

# Facteurs époque (année de tournage)
SEUIL_EPOQUE_TRES_ANCIENNE = 1960
SEUIL_EPOQUE_ANCIENNE = 1980
SEUIL_EPOQUE_RECENTE = 2000
FACTEUR_TRES_ANCIEN = 1.4
FACTEUR_ANCIEN = 1.2
FACTEUR_MODERNE = 1.0
FACTEUR_RECENT = 0.9

# Facteurs concurrence (nb séquences publiées proches)
SEUIL_CONCURRENCE_FAIBLE = 1
SEUIL_CONCURRENCE_FORTE = 5
FACTEUR_CONCURRENCE_NULLE = 1.0
FACTEUR_CONCURRENCE_FAIBLE = 0.9
FACTEUR_CONCURRENCE_FORTE = 0.8

# Part réseaux (règle 11 — 70/30 transparent)
FACTEUR_RESEAUX = 0.45  # 45 % du prix documentaire

# Fourchette ± 20 %
RATIO_FOURCHETTE_BASSE = 0.8
RATIO_FOURCHETTE_HAUTE = 1.2


# ─── Dataclass résultat ────────────────────────────────────────────────────────


@dataclass
class PropositionPrix:
    """Résultat de la proposition de prix par l'IA pour une séquence."""

    prix_documentaire_millimes: int
    fourchette_basse_millimes: int
    fourchette_haute_millimes: int
    raison: str
    prix_reseaux_millimes: int
    prix_education_millimes: int = field(default=0)


# ─── Fonctions utilitaires ─────────────────────────────────────────────────────


def _arrondir_au_dinar(millimes: float) -> int:
    """Arrondit un montant en millimes au dinar le plus proche (multiple de 1 000)."""
    return round(millimes / 1_000) * 1_000


def _facteur_duree(duree_secondes: float) -> tuple[float, str]:
    """Retourne le facteur durée et sa description lisible."""
    if duree_secondes < SEUIL_DUREE_COURTE:
        return FACTEUR_DUREE_COURTE, f"{int(duree_secondes)} s (courte)"
    if duree_secondes <= SEUIL_DUREE_LONGUE:
        return FACTEUR_DUREE_NORMALE, f"{int(duree_secondes)} s"
    return FACTEUR_DUREE_LONGUE, f"{int(duree_secondes)} s (longue)"


def _facteur_epoque(annee: int | None) -> tuple[float, str]:
    """Retourne le facteur époque et sa description lisible."""
    if annee is None:
        return FACTEUR_MODERNE, "époque inconnue"
    if annee < SEUIL_EPOQUE_TRES_ANCIENNE:
        return FACTEUR_TRES_ANCIEN, f"années {annee} (très ancienne)"
    if annee < SEUIL_EPOQUE_ANCIENNE:
        return FACTEUR_ANCIEN, f"années {annee} (ancienne)"
    if annee < SEUIL_EPOQUE_RECENTE:
        return FACTEUR_MODERNE, f"années {annee}"
    return FACTEUR_RECENT, f"années {annee} (récente)"


def _facteur_concurrence(nb_proches: int) -> tuple[float, str]:
    """Retourne le facteur concurrence et sa description lisible."""
    if nb_proches < SEUIL_CONCURRENCE_FAIBLE:
        return FACTEUR_CONCURRENCE_NULLE, "aucune séquence proche publiée"
    if nb_proches <= SEUIL_CONCURRENCE_FORTE:
        return (
            FACTEUR_CONCURRENCE_FAIBLE,
            f"{nb_proches} séquence(s) proche(s) publiée(s)",
        )
    return (
        FACTEUR_CONCURRENCE_FORTE,
        f"{nb_proches} séquences proches publiées (forte concurrence)",
    )


# ─── Fonction principale ───────────────────────────────────────────────────────


def proposer_prix(sequence, nb_sequences_proches: int) -> PropositionPrix:
    """Propose un prix documentaire pour *sequence* selon la formule transparente.

    Args:
        sequence: Instance du modèle Sequence (doit avoir `duree_secondes`
                  et optionnellement `annee_tournage`).
        nb_sequences_proches: Nombre de séquences publiées du même lieu/époque.

    Returns:
        PropositionPrix avec tous les montants en millimes.
    """
    duree_s = float(getattr(sequence, "duree_secondes", 0) or 0)
    annee = getattr(sequence, "annee_tournage", None)

    fact_duree, desc_duree = _facteur_duree(duree_s)
    fact_epoque, desc_epoque = _facteur_epoque(annee)
    fact_conc, desc_conc = _facteur_concurrence(nb_sequences_proches)

    prix_brut = PRIX_BASE_MILLIMES * fact_duree * fact_epoque * fact_conc
    prix_doc = _arrondir_au_dinar(prix_brut)

    fourchette_basse = _arrondir_au_dinar(prix_doc * RATIO_FOURCHETTE_BASSE)
    fourchette_haute = _arrondir_au_dinar(prix_doc * RATIO_FOURCHETTE_HAUTE)
    prix_reseaux = _arrondir_au_dinar(prix_doc * FACTEUR_RESEAUX)

    raison = f"{desc_duree}, {desc_epoque}, {desc_conc}"

    return PropositionPrix(
        prix_documentaire_millimes=prix_doc,
        fourchette_basse_millimes=fourchette_basse,
        fourchette_haute_millimes=fourchette_haute,
        raison=raison,
        prix_reseaux_millimes=prix_reseaux,
        prix_education_millimes=0,
    )


# ─── Entrée pipeline (appelée par taches.py) ──────────────────────────────────


def proposer_prix_archive(db: Session, archive_id: uuid.UUID) -> int:
    """Propose un prix pour chaque séquence de *archive_id*.

    Enregistre la proposition dans ``sequence.validations["prix_ia"]`` et crée
    une entrée dans le journal.  L'archiveur valide ou modifie le prix en C9
    avant toute publication (règle éthique 8).

    Returns:
        Nombre de séquences traitées.
    """
    # Import tardif pour éviter les dépendances circulaires au niveau module
    from app.models.journal import EvenementJournal  # noqa: PLC0415
    from app.models.sequences import Sequence  # noqa: PLC0415

    sequences = (
        db.execute(select(Sequence).where(Sequence.archive_id == archive_id))
        .scalars()
        .all()
    )

    # Compter les séquences publiées proches pour tout l'archive d'un coup
    # (approximation : même archive_id = même lieu/époque globale)
    nb_publiees_proches = (
        db.scalar(
            select(func.count(Sequence.id)).where(
                Sequence.archive_id == archive_id,
                Sequence.statut == "publie",
            )
        )
        or 0
    )

    for seq in sequences:
        proposition = proposer_prix(seq, nb_publiees_proches)

        # Stocker dans validations["prix_ia"] — l'archiveur valide en C9
        validations = dict(seq.validations or {})
        validations["prix_ia"] = {
            "prix_documentaire_millimes": proposition.prix_documentaire_millimes,
            "fourchette_basse_millimes": proposition.fourchette_basse_millimes,
            "fourchette_haute_millimes": proposition.fourchette_haute_millimes,
            "prix_reseaux_millimes": proposition.prix_reseaux_millimes,
            "prix_education_millimes": proposition.prix_education_millimes,
            "raison": proposition.raison,
        }
        seq.validations = validations

        # Journal
        evenement = EvenementJournal(
            archive_id=archive_id,
            sequence_id=seq.id,
            action="prix.propose",
            details={
                "prix_documentaire_millimes": proposition.prix_documentaire_millimes,
                "raison": proposition.raison,
            },
            produit_par_ia=True,
        )
        db.add(evenement)

    db.commit()
    return len(sequences)
