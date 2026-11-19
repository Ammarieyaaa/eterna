"""Vérification par l'archiveur (C5 à C9) : état des étapes et corrections des séquences.

Règle 8 : l'IA prépare, l'archiveur valide tout. Une étape est validée pour l'archive
quand chacune de ses séquences porte la validation (`Sequence.validations[etape]`,
avec qui et quand). Règle 6 : « transcription » validée = transcription relue.

Aucune fonction de ce module ne publie une séquence : seule la signature le fait
(`app.services.signature`).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import (
    AccordPersonne,
    Archive,
    Segment,
    Sequence,
    SousTitre,
    Utilisateur,
)
from app.models.base import maintenant_utc
from app.services import stockage

# Ordre du fil d'étapes de l'interface, et écran qui valide chaque étape.
LIBELLES = {
    "sequences": "Séquences",
    "titres": "Titres et descriptions",
    "transcription": "Transcription",
    "sous_titres": "Sous-titres",
    "droits": "Droits et accords",
    "prix": "Prix",
}


class VerificationImpossible(Exception):
    """Opération refusée dans l'état actuel (409) ; le message est pour l'archiveur."""


@dataclass
class EtatEtape:
    etape: str
    libelle: str
    requise: bool
    validee: bool
    detail: str | None = None


def sequences_de(db: Session, archive_id: uuid.UUID) -> list[Sequence]:
    return list(
        db.scalars(
            select(Sequence)
            .where(Sequence.archive_id == archive_id)
            .order_by(Sequence.debut_s)
        )
    )


def _sous_titres(db: Session, sequences: list[Sequence]) -> list[SousTitre]:
    if not sequences:
        return []
    return list(
        db.scalars(
            select(SousTitre).where(
                SousTitre.sequence_id.in_([s.id for s in sequences])
            )
        )
    )


def etat(db: Session, archive: Archive) -> list[EtatEtape]:
    """État de chaque étape, dans l'ordre du fil d'étapes (`GET …/verification`)."""
    options = archive.options_ia or {}
    sequences = sequences_de(db, archive.id)
    sous_titres = _sous_titres(db, sequences)

    def validee(etape: str) -> bool:
        return bool(sequences) and all(
            etape in (s.validations or {}) for s in sequences
        )

    etats: list[EtatEtape] = [
        EtatEtape(
            "sequences",
            LIBELLES["sequences"],
            True,
            validee("sequences"),
            None if sequences else "Aucune séquence : le découpage n'a rien proposé.",
        )
    ]
    if options.get("titres", True):
        etats.append(EtatEtape("titres", LIBELLES["titres"], True, validee("titres")))
    etats.append(
        EtatEtape(
            "transcription",
            LIBELLES["transcription"],
            True,
            validee("transcription"),
        )
    )
    if options.get("sous_titres", True):
        if sous_titres:
            non_relus = sum(1 for st in sous_titres if not st.relu)
            # Une séquence sans parole n'a aucun sous-titre : rien à relire, elle ne bloque pas
            # l'étape (C7 ne l'affiche pas). Seules les séquences sous-titrées doivent être validées.
            avec_sous_titres = {st.sequence_id for st in sous_titres}
            relues = all(
                "sous_titres" in (s.validations or {})
                for s in sequences
                if s.id in avec_sous_titres
            )
            etats.append(
                EtatEtape(
                    "sous_titres",
                    LIBELLES["sous_titres"],
                    True,
                    relues and non_relus == 0,
                    f"{non_relus} lignes à relire." if non_relus else None,
                )
            )
        else:
            etats.append(
                EtatEtape(
                    "sous_titres",
                    LIBELLES["sous_titres"],
                    False,
                    False,
                    "Aucun sous-titre produit pour l'instant : rien à relire.",
                )
            )
    etats.append(
        EtatEtape(
            "droits",
            LIBELLES["droits"],
            True,
            validee("droits") and archive.droits_detenus,
            None
            if archive.droits_detenus
            else "Les droits de l'archive ne sont pas confirmés.",
        )
    )
    if options.get("prix", True):
        etats.append(EtatEtape("prix", LIBELLES["prix"], True, validee("prix")))
    return etats


def etapes_manquantes(db: Session, archive: Archive) -> list[str]:
    return [e.etape for e in etat(db, archive) if e.requise and not e.validee]


def exiger_modifiable(archive: Archive) -> None:
    if archive.statut != "a_verifier":
        raise VerificationImpossible(
            f"Cette archive n'est pas en cours de vérification (statut : {archive.statut})."
        )


def valider(
    db: Session,
    archive: Archive,
    etapes: list[str],
    utilisateur: Utilisateur,
    sequences: list[Sequence] | None = None,
) -> None:
    """Marque des étapes validées (par qui, quand) sur les séquences données ou toutes."""
    exiger_modifiable(archive)
    inconnues = set(etapes) - set(LIBELLES)
    if inconnues:
        raise ValueError(f"Étape inconnue : {', '.join(sorted(inconnues))}")
    marque = {"par": str(utilisateur.id), "le": maintenant_utc().isoformat()}
    for sequence in (
        sequences if sequences is not None else sequences_de(db, archive.id)
    ):
        # Nouveau dictionnaire : SQLAlchemy ne voit pas les modifications en place.
        sequence.validations = {
            **(sequence.validations or {}),
            **{e: marque for e in etapes},
        }
    db.flush()


def devalider(sequence: Sequence) -> None:
    """Le contenu a changé (fusion, recoupe) : tout est à revalider."""
    sequence.validations = {}


def renumeroter(db: Session, archive_id: uuid.UUID) -> None:
    """Numéros 1, 2, 3… dans l'ordre chronologique (contrainte unique respectée)."""
    sequences = sequences_de(db, archive_id)
    for i, s in enumerate(sequences, start=1):
        s.numero = -i
    db.flush()
    for i, s in enumerate(sequences, start=1):
        s.numero = i
    db.flush()


def _deplacer(db: Session, de: Sequence, vers: Sequence, a_partir_de: float) -> None:
    for modele in (Segment, SousTitre):
        db.execute(
            update(modele)
            .where(modele.sequence_id == de.id, modele.debut_s >= a_partir_de)
            .values(sequence_id=vers.id)
        )


def fusionner(db: Session, archive: Archive, ids: list[uuid.UUID]) -> Sequence:
    """Fusionne deux séquences voisines en une seule (C5)."""
    exiger_modifiable(archive)
    sequences = sequences_de(db, archive.id)
    positions = [i for i, s in enumerate(sequences) if s.id in set(ids)]
    if len(set(ids)) != 2 or len(positions) != 2 or positions[1] - positions[0] != 1:
        raise VerificationImpossible(
            "Choisissez deux séquences voisines de cette archive."
        )
    premiere, seconde = sequences[positions[0]], sequences[positions[1]]
    _deplacer(db, seconde, premiere, a_partir_de=float("-inf"))
    for accord in db.scalars(
        select(AccordPersonne).where(AccordPersonne.sequence_id == seconde.id)
    ):
        accord.sequence_id = premiere.id
    premiere.fin_s = seconde.fin_s
    devalider(premiere)
    db.flush()
    db.delete(seconde)
    db.flush()
    renumeroter(db, archive.id)
    return premiere


def recouper(db: Session, archive: Archive, sequence: Sequence, a_s: float) -> Sequence:
    """Coupe une séquence en deux à `a_s` secondes (C5). Renvoie la nouvelle."""
    exiger_modifiable(archive)
    if not sequence.debut_s < a_s < sequence.fin_s:
        raise VerificationImpossible(
            "Le point de coupe doit être à l'intérieur de la séquence."
        )
    nouvelle = Sequence(
        archive_id=archive.id,
        numero=-1_000_000,  # provisoire, renuméroté juste après
        debut_s=a_s,
        fin_s=sequence.fin_s,
        lieu=sequence.lieu,
        annee=sequence.annee,
        prix_documentaire_millimes=sequence.prix_documentaire_millimes,
    )
    db.add(nouvelle)
    db.flush()
    _deplacer(db, sequence, nouvelle, a_partir_de=a_s)
    # Les personnes filmées peuvent apparaître des deux côtés : on garde leurs accords.
    for accord in db.scalars(
        select(AccordPersonne).where(AccordPersonne.sequence_id == sequence.id)
    ):
        db.add(
            AccordPersonne(
                sequence_id=nouvelle.id,
                description=accord.description,
                statut=accord.statut,
                cle_document=accord.cle_document,
            )
        )
    sequence.fin_s = a_s
    # L'aperçu et la vignette couvraient les deux moitiés : on les efface pour qu'une
    # moitié bloquée ne soit jamais visible dans l'aperçu de l'autre (règles 1 et 10).
    # Le worker les refait aux nouvelles bornes (`apercus.regenerer_apercus`).
    sequence.cle_apercu = None
    sequence.cle_vignette = None
    devalider(sequence)
    db.flush()
    renumeroter(db, archive.id)
    return nouvelle


def supprimer(db: Session, archive: Archive, sequence: Sequence) -> None:
    """Retire une séquence (C5). La transcription reste, rattachée à l'archive seule."""
    exiger_modifiable(archive)
    db.execute(
        update(Segment)
        .where(Segment.sequence_id == sequence.id)
        .values(sequence_id=None)
    )
    db.delete(sequence)
    db.flush()
    renumeroter(db, archive.id)


def resume_sequence(db: Session, sequence: Sequence) -> dict[str, Any]:
    accords = list(
        db.scalars(
            select(AccordPersonne).where(AccordPersonne.sequence_id == sequence.id)
        )
    )
    return {
        "id": str(sequence.id),
        "numero": sequence.numero,
        "debut_s": sequence.debut_s,
        "fin_s": sequence.fin_s,
        "raison_coupure": sequence.raison_coupure,
        "titre": sequence.titre,
        "description": sequence.description,
        "lieu": sequence.lieu,
        "annee": sequence.annee,
        "mots_cles": sequence.mots_cles,
        "prix_documentaire_millimes": sequence.prix_documentaire_millimes,
        # P-05 : proposition de l'IA, affichée à côté de « Votre prix » en C9.
        "prix_propose": sequence.prix_propose,
        "statut": sequence.statut,
        # Pour choisir et relire : vignette et aperçu de la séquence (liens signés courts).
        "vignette": stockage.lien_signe(sequence.cle_vignette),
        "apercu": stockage.lien_signe(sequence.cle_apercu),
        "validations": sorted((sequence.validations or {}).keys()),
        "accords": [
            {"id": str(a.id), "description": a.description, "statut": a.statut}
            for a in accords
        ],
    }
