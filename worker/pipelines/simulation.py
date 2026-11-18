"""Étapes simulées pour le test de bout en bout (CI-05, `MODELES_SIMULES=true`).

Sous-titres (P-04), titres et descriptions (P-12) et prix (P-05) sont écrits par des
modèles ou des formules qui ne sont pas toujours prêts. Ici, le worker les remplace par
des valeurs fixes, pour que l'archiveur ait quelque chose à relire, valider et signer.

Règles 6 et 8 : les sous-titres restent « à vérifier » et « non relus » ; rien n'est
publié ici, seule la signature de l'archiveur publie (règle 9).
"""

from __future__ import annotations

import uuid

from app.models import Archive, Segment, Sequence, SousTitre
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

PRIX_SIMULE_MILLIMES = 60_000  # 60 DT
DESCRIPTION_SIMULEE = (
    "Séquence préparée sans modèle d'IA, pour le test de bout en bout. "
    "Texte simulé : il ne décrit pas vraiment la vidéo."
)


def _sequences(db: Session, archive_id: uuid.UUID) -> list[Sequence]:
    return list(
        db.scalars(
            select(Sequence)
            .where(Sequence.archive_id == archive_id)
            .order_by(Sequence.debut_s)
        )
    )


def sous_titres_simules(db: Session, archive_id: uuid.UUID) -> int:
    """Un sous-titre par segment et par langue demandée, « à vérifier », non relu."""
    archive = db.get(Archive, archive_id)
    langues = (archive.options_ia or {}).get("langues_sous_titres") or ["fr"]
    nombre = 0
    for sequence in _sequences(db, archive_id):
        segments = list(
            db.scalars(
                select(Segment)
                .where(Segment.sequence_id == sequence.id)
                .order_by(Segment.debut_s)
            )
        )
        # Relance : on remplace les lignes simulées, jamais celles que l'archiveur a relues.
        db.execute(
            delete(SousTitre).where(
                SousTitre.sequence_id == sequence.id, SousTitre.relu.is_(False)
            )
        )
        for langue in langues:
            for segment in segments:
                texte = segment.texte
                if langue != "fr":
                    texte = f"[{langue}, simulé] {texte}"
                db.add(
                    SousTitre(
                        sequence_id=sequence.id,
                        langue=langue,
                        debut_s=segment.debut_s,
                        fin_s=segment.fin_s,
                        texte=texte,
                        a_verifier=True,
                        relu=False,
                    )
                )
                nombre += 1
    db.flush()
    return nombre


def titres_simules(db: Session, archive_id: uuid.UUID) -> int:
    """Titre et description fixes pour chaque séquence qui n'en a pas encore."""
    archive = db.get(Archive, archive_id)
    nombre = 0
    for sequence in _sequences(db, archive_id):
        if sequence.titre:
            continue
        premier = db.scalar(
            select(Segment.texte)
            .where(Segment.sequence_id == sequence.id)
            .order_by(Segment.debut_s)
            .limit(1)
        )
        debut = (premier or archive.titre).rstrip(" .")
        sequence.titre = f"{debut[:80]}"
        sequence.description = DESCRIPTION_SIMULEE
        nombre += 1
    db.flush()
    return nombre


def prix_simules(db: Session, archive_id: uuid.UUID) -> int:
    """Prix documentaire fixe (la formule transparente de P-05 n'est pas utilisée)."""
    nombre = 0
    for sequence in _sequences(db, archive_id):
        if sequence.prix_documentaire_millimes is None:
            sequence.prix_documentaire_millimes = PRIX_SIMULE_MILLIMES
            nombre += 1
    db.flush()
    return nombre
