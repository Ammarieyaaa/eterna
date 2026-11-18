"""Règles 1 et 10 : seule une séquence publiée, avec droits et accords, est visible."""

import uuid
from collections.abc import Callable
from datetime import UTC, datetime

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models import AccordPersonne, Archive, DemandeRetrait, Sequence, Utilisateur


def _sequence(
    db: Session, statut_archive: str = "publiee", droits: bool = True
) -> Sequence:
    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Fonds de test",
        role="archiveur",
        mot_de_passe_hash="argon2-factice",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Mariage à Sfax, 1974",
        cle_original=f"originaux/{uuid.uuid4()}.mp4",
        empreinte_sha256="a" * 64,
        statut=statut_archive,
        droits_detenus=droits,
    )
    db.add(archive)
    db.flush()
    sequence = Sequence(
        archive_id=archive.id,
        numero=1,
        debut_s=0.0,
        fin_s=42.5,
        statut="publiee",
        prix_documentaire_millimes=90000,
    )
    db.add(sequence)
    db.flush()
    return sequence


def _accord(db: Session, sequence: Sequence, statut: str) -> None:
    db.add(
        AccordPersonne(sequence_id=sequence.id, description="La mariée", statut=statut)
    )


def _retrait(db: Session, sequence: Sequence, statut: str) -> None:
    decideur = None
    if statut != "a_decider":
        decideur = Utilisateur(
            email=f"admin-{uuid.uuid4().hex[:8]}@exemple.org",
            nom="Équipe",
            role="admin",
            mot_de_passe_hash="argon2-factice",
        )
        db.add(decideur)
        db.flush()
    db.add(
        DemandeRetrait(
            sequence_id=sequence.id,
            qui="proche",
            message="Ma grand-mère n'a jamais donné son accord.",
            statut=statut,
            decide_par=decideur.id if decideur else None,
            decide_le=datetime.now(UTC) if decideur else None,
        )
    )


def _deux_personnes_une_sans_accord(db: Session, sequence: Sequence) -> None:
    _accord(db, sequence, "accord")
    _accord(db, sequence, "manquant")


def _visible(db: Session, sequence: Sequence) -> bool:
    db.flush()
    requete = text("SELECT count(*) FROM sequences_visibles WHERE id = :id")
    return db.scalar(requete, {"id": sequence.id}) == 1


Preparation = Callable[[Session, Sequence], None]

CAS: dict[str, tuple[Preparation, bool]] = {
    "publiee_avec_accord": (lambda db, s: _accord(db, s, "accord"), True),
    "publiee_sans_personne_filmee": (lambda db, s: None, True),
    "accord_manquant": (lambda db, s: _accord(db, s, "manquant"), False),
    "accord_refuse": (lambda db, s: _accord(db, s, "refuse"), False),
    "une_personne_sur_deux_sans_accord": (_deux_personnes_une_sans_accord, False),
    "retrait_en_cours": (lambda db, s: _retrait(db, s, "a_decider"), False),
    "retrait_accepte": (lambda db, s: _retrait(db, s, "retiree"), False),
    "retrait_refuse_puis_retablie": (lambda db, s: _retrait(db, s, "retablie"), True),
    "brouillon": (lambda db, s: setattr(s, "statut", "brouillon"), False),
    "bloquee": (lambda db, s: setattr(s, "statut", "bloquee"), False),
}


@pytest.mark.parametrize("nom", CAS)
def test_visibilite_sequence(db: Session, nom: str) -> None:
    preparer, attendu = CAS[nom]
    sequence = _sequence(db)
    preparer(db, sequence)
    assert _visible(db, sequence) is attendu


@pytest.mark.parametrize("statut_archive", ["depose", "a_verifier", "bloquee"])
def test_archive_non_publiee_invisible(db: Session, statut_archive: str) -> None:
    sequence = _sequence(db, statut_archive=statut_archive)
    assert _visible(db, sequence) is False


def test_droits_inconnus_invisible(db: Session) -> None:
    sequence = _sequence(db, droits=False)
    assert _visible(db, sequence) is False


def test_retrait_bloque_immediatement(db: Session) -> None:
    sequence = _sequence(db)
    assert _visible(db, sequence) is True
    _retrait(db, sequence, "a_decider")
    assert _visible(db, sequence) is False
