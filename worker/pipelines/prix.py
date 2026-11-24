"""Pipeline P-05 : proposition de prix par l'IA.

Formule transparente :
  - Base : 30 DT (30 000 millimes), soit 15 à 47 DT selon la séquence (60 DT avant le
    23 novembre 2026 : jugé trop cher par l'équipe pour le public visé)
  - Facteur durée : < 30 s → ×0,7 | 30-60 s → ×1,0 | > 60 s → ×1,2
  - Facteur époque : avant 1960 → ×1,3 | 1960-1980 → ×1,2 | 1980-2000 → ×1,0 | après → ×0,9
  - Facteur concurrence : 0 proche → ×1,0 | 1-5 → ×0,9 | > 5 → ×0,8
  - Réseaux = 45 % du documentaire, arrondi au dinar
  - Éducation = 0 (toujours gratuit)
  - Fourchette ± 20 %, arrondie au dinar
  - Tous les montants en millimes (1 DT = 1 000 millimes)

La proposition est stockée à part, dans `sequence.prix_propose` (marquée « proposé
par l'IA ») : elle ne se mélange pas aux validations de l'archiveur. Elle préremplit
« Votre prix » s'il est vide ; l'archiveur l'accepte ou la change en C9, et coche
lui-même « Validé » (règle 8). Une proposition n'écrase jamais un prix déjà fixé.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from sqlalchemy import func, select
from sqlalchemy.orm import Session

# ─── Constantes ────────────────────────────────────────────────────────────────

PRIX_BASE_MILLIMES = 30_000  # 30 DT

# Facteurs durée (secondes)
SEUIL_DUREE_COURTE = 30
SEUIL_DUREE_LONGUE = 60
FACTEUR_DUREE_COURTE = 0.7
FACTEUR_DUREE_NORMALE = 1.0
FACTEUR_DUREE_LONGUE = 1.2

# Facteurs époque (année de tournage)
SEUIL_EPOQUE_TRES_ANCIENNE = 1960
SEUIL_EPOQUE_ANCIENNE = 1980
SEUIL_EPOQUE_RECENTE = 2000
FACTEUR_TRES_ANCIEN = 1.3
FACTEUR_ANCIEN = 1.2
FACTEUR_MODERNE = 1.0
FACTEUR_RECENT = 0.9

# Facteurs concurrence (nb séquences publiées proches)
SEUIL_CONCURRENCE_FAIBLE = 1
SEUIL_CONCURRENCE_FORTE = 5
FACTEUR_CONCURRENCE_NULLE = 1.0
FACTEUR_CONCURRENCE_FAIBLE = 0.9
FACTEUR_CONCURRENCE_FORTE = 0.8

# Prix réseaux sociaux = 45 % du prix documentaire (la part 70/30 se calcule ensuite)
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
    # Les éléments de la raison, sans phrase : l'interface les écrit dans la langue du site.
    elements: dict = field(default_factory=dict)


# ─── Fonctions utilitaires ─────────────────────────────────────────────────────


def _arrondir_au_dinar(millimes: float) -> int:
    """Arrondit un montant en millimes au dinar le plus proche (multiple de 1 000)."""
    return round(millimes / 1_000) * 1_000


def _duree_lisible(duree_secondes: float) -> str:
    """« 45 s », « 2 min 30 »."""
    secondes = int(round(duree_secondes))
    if secondes < 60:
        return f"{secondes} s"
    minutes, reste = divmod(secondes, 60)
    return f"{minutes} min {reste:02d}" if reste else f"{minutes} min"


def _taille(duree_secondes: float) -> str:
    if duree_secondes < SEUIL_DUREE_COURTE:
        return "courte"
    return "normale" if duree_secondes <= SEUIL_DUREE_LONGUE else "longue"


def _epoque(annee: int | None) -> str:
    if annee is None:
        return "inconnue"
    if annee < SEUIL_EPOQUE_TRES_ANCIENNE:
        return "tres_ancienne"
    if annee < SEUIL_EPOQUE_ANCIENNE:
        return "ancienne"
    return "moderne" if annee < SEUIL_EPOQUE_RECENTE else "recente"


def _concurrence(nb_proches: int) -> str:
    if nb_proches < SEUIL_CONCURRENCE_FAIBLE:
        return "nulle"
    return "faible" if nb_proches <= SEUIL_CONCURRENCE_FORTE else "forte"


def _facteur_duree(duree_secondes: float) -> tuple[float, str]:
    """Retourne le facteur durée et sa description lisible."""
    lisible = _duree_lisible(duree_secondes)
    if duree_secondes < SEUIL_DUREE_COURTE:
        return FACTEUR_DUREE_COURTE, f"{lisible} (courte)"
    if duree_secondes <= SEUIL_DUREE_LONGUE:
        return FACTEUR_DUREE_NORMALE, lisible
    return FACTEUR_DUREE_LONGUE, f"{lisible} (longue)"


def _facteur_epoque(annee: int | None) -> tuple[float, str]:
    """Retourne le facteur époque et sa description lisible (« années 1970 »)."""
    if annee is None:
        return FACTEUR_MODERNE, "époque inconnue"
    decennie = f"années {annee // 10 * 10}"
    if annee < SEUIL_EPOQUE_TRES_ANCIENNE:
        return FACTEUR_TRES_ANCIEN, f"{decennie} (très ancienne)"
    if annee < SEUIL_EPOQUE_ANCIENNE:
        return FACTEUR_ANCIEN, f"{decennie} (ancienne)"
    if annee < SEUIL_EPOQUE_RECENTE:
        return FACTEUR_MODERNE, decennie
    return FACTEUR_RECENT, f"{decennie} (récente)"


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
        sequence: Instance du modèle Sequence (`debut_s`, `fin_s`, `annee`).
        nb_sequences_proches: Nombre de séquences publiées du même lieu/époque.

    Returns:
        PropositionPrix avec tous les montants en millimes.
    """
    duree_s = max(float(sequence.fin_s or 0) - float(sequence.debut_s or 0), 0.0)
    annee = sequence.annee

    fact_duree, desc_duree = _facteur_duree(duree_s)
    fact_epoque, desc_epoque = _facteur_epoque(annee)
    fact_conc, desc_conc = _facteur_concurrence(nb_sequences_proches)

    prix_brut = PRIX_BASE_MILLIMES * fact_duree * fact_epoque * fact_conc
    prix_doc = _arrondir_au_dinar(prix_brut)

    fourchette_basse = _arrondir_au_dinar(prix_doc * RATIO_FOURCHETTE_BASSE)
    fourchette_haute = _arrondir_au_dinar(prix_doc * RATIO_FOURCHETTE_HAUTE)
    prix_reseaux = _arrondir_au_dinar(prix_doc * FACTEUR_RESEAUX)

    raison = f"{desc_duree}, {desc_epoque}, {desc_conc}"
    elements = {
        "duree_s": int(round(duree_s)),
        "taille": _taille(duree_s),
        "decennie": annee // 10 * 10 if annee is not None else None,
        "epoque": _epoque(annee),
        "proches": nb_sequences_proches,
        "concurrence": _concurrence(nb_sequences_proches),
    }

    return PropositionPrix(
        prix_documentaire_millimes=prix_doc,
        fourchette_basse_millimes=fourchette_basse,
        fourchette_haute_millimes=fourchette_haute,
        raison=raison,
        prix_reseaux_millimes=prix_reseaux,
        prix_education_millimes=0,
        elements=elements,
    )


# ─── Entrée pipeline (appelée par taches.py) ──────────────────────────────────


def _nb_proches(db: Session, seq) -> int:
    """Séquences déjà publiées du même lieu et de la même décennie (autres archives comprises)."""
    from app.models.sequences import Sequence

    if not seq.lieu and seq.annee is None:
        return 0  # rien pour comparer : on ne suppose aucune concurrence
    conditions = [Sequence.statut == "publiee", Sequence.id != seq.id]
    if seq.lieu:
        conditions.append(func.lower(Sequence.lieu) == seq.lieu.lower())
    if seq.annee is not None:
        decennie = seq.annee // 10 * 10
        conditions.append(Sequence.annee.between(decennie, decennie + 9))
    return db.scalar(select(func.count(Sequence.id)).where(*conditions)) or 0


def proposer_prix_archive(db: Session, archive_id: uuid.UUID) -> int:
    """Propose un prix pour chaque séquence de *archive_id* (étape « prix » du worker).

    La proposition va dans ``sequence.prix_propose`` (« proposé par l'IA ») et
    préremplit ``prix_documentaire_millimes`` seulement s'il est vide : un prix déjà
    fixé par l'archiveur n'est jamais écrasé. L'archiveur valide ou change le prix en
    C9 avant toute publication (règle 8). Rien n'est validé ici (``db.commit()`` par
    l'appelant).

    Returns:
        Nombre de séquences traitées.
    """
    from app.models import Archive
    from app.models.sequences import Sequence
    from app.services import journal

    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")
    sequences = list(
        db.scalars(
            select(Sequence)
            .where(Sequence.archive_id == archive_id)
            .order_by(Sequence.numero)
        )
    )

    for seq in sequences:
        proposition = proposer_prix(seq, _nb_proches(db, seq))
        seq.prix_propose = {
            "prix_documentaire_millimes": proposition.prix_documentaire_millimes,
            "fourchette_basse_millimes": proposition.fourchette_basse_millimes,
            "fourchette_haute_millimes": proposition.fourchette_haute_millimes,
            "prix_reseaux_millimes": proposition.prix_reseaux_millimes,
            "prix_education_millimes": proposition.prix_education_millimes,
            "raison": proposition.raison,
            "elements": proposition.elements,
            "propose_par": "ia",
        }
        if seq.prix_documentaire_millimes is None:
            seq.prix_documentaire_millimes = proposition.prix_documentaire_millimes

    db.flush()
    journal.ecrire(
        db,
        acteur="ia",
        action="prix.propose",
        objet=archive,
        details={
            "sequences": len(sequences),
            "formule": "30 DT × durée × époque × séquences proches publiées",
            "valides": False,  # l'archiveur valide en C9 (règle 8)
        },
    )
    return len(sequences)
