"""Indexation : un vecteur par segment transcrit, écrit dans `segment.vecteur` (pgvector).

Le texte indexé est la parole originale, plus son sous-titre français s'il existe :
une recherche en français retrouve ainsi un passage dit en derja ou en wolof.
La vectorisation vient de `app.services.embeddings`, le même module que l'API
utilise pour les requêtes (préfixes `passage: ` / `query: `).
"""

from __future__ import annotations

import uuid

from app.models import Archive, Segment, SousTitre, TachePreparation
from app.services import journal
from app.services.embeddings import ModeleVecteurs, vecteurs_passages
from sqlalchemy import select
from sqlalchemy.orm import Session

ETAPE = "indexation"
LANGUE_PASSERELLE = "fr"


def texte_a_indexer(segment: Segment, sous_titres_fr: list[SousTitre]) -> str:
    """Parole originale + sous-titres français qui recouvrent le segment."""
    morceaux = [segment.texte.strip()]
    for st in sous_titres_fr:
        recouvre = st.debut_s < segment.fin_s and st.fin_s > segment.debut_s
        texte = st.texte.strip()
        if recouvre and texte and texte not in morceaux:
            morceaux.append(texte)
    return " ".join(m for m in morceaux if m)


def _sous_titres_fr(
    db: Session, segments: list[Segment]
) -> dict[uuid.UUID, list[SousTitre]]:
    sequences = {s.sequence_id for s in segments if s.sequence_id}
    if not sequences:
        return {}
    lignes = db.scalars(
        select(SousTitre).where(
            SousTitre.sequence_id.in_(sequences),
            SousTitre.langue == LANGUE_PASSERELLE,
        )
    ).all()
    par_sequence: dict[uuid.UUID, list[SousTitre]] = {}
    for st in lignes:
        par_sequence.setdefault(st.sequence_id, []).append(st)
    return par_sequence


def indexer_segments(
    db: Session, segments: list[Segment], modele: ModeleVecteurs | None = None
) -> int:
    """Calcule et écrit le vecteur de chaque segment. Rien n'est validé ici."""
    if not segments:
        return 0
    sous_titres = _sous_titres_fr(db, segments)
    textes = [
        texte_a_indexer(s, sous_titres.get(s.sequence_id, []) if s.sequence_id else [])
        for s in segments
    ]
    for segment, vecteur in zip(
        segments, vecteurs_passages(textes, modele), strict=True
    ):
        segment.vecteur = vecteur
    db.flush()
    return len(segments)


def _tache(db: Session, archive_id: uuid.UUID) -> TachePreparation:
    tache = db.scalars(
        select(TachePreparation).where(
            TachePreparation.archive_id == archive_id,
            TachePreparation.etape == ETAPE,
        )
    ).one_or_none()
    if tache is None:
        tache = TachePreparation(archive_id=archive_id, etape=ETAPE)
        db.add(tache)
    return tache


def indexer_archive(
    db: Session, archive_id: uuid.UUID, modele: ModeleVecteurs | None = None
) -> int:
    """Tâche du pipeline : vectorise tous les segments de l'archive, journalise.

    À relancer après la traduction des sous-titres (P-04) : le texte indexé change.
    En cas d'échec, la tâche passe « echouee » avec un message en français.
    """
    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")

    tache = _tache(db, archive_id)
    tache.statut, tache.progression, tache.message = "en_cours", 0, None
    db.commit()

    try:
        segments = list(
            db.scalars(
                select(Segment)
                .where(Segment.archive_id == archive_id)
                .order_by(Segment.debut_s)
            )
        )
        nombre = indexer_segments(db, segments, modele)
        tache.statut, tache.progression = "terminee", 100
        tache.message = f"{nombre} passages indexés pour la recherche."
        journal.ecrire(
            db,
            acteur="ia",
            action="indexation",
            objet=archive,
            details={"segments": nombre},
        )
        db.commit()
    except Exception as erreur:
        db.rollback()
        tache = _tache(db, archive_id)
        tache.statut = "echouee"
        tache.message = f"L'indexation a échoué : {erreur}"
        db.commit()
        raise
    return nombre
