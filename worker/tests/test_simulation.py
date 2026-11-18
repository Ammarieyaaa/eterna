"""Étapes simulées du test de bout en bout (CI-05) : sous-titres, titres, prix, transcription."""

import uuid

import pytest
from app.core.config import settings
from app.models import (
    Archive,
    Segment,
    Sequence,
    SousTitre,
    Utilisateur,
)

import taches
from pipelines import simulation
from pipelines.transcription import transcrire


def _archive_decoupee(db, options: dict | None = None) -> tuple[Archive, Sequence]:
    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Fonds Mémoire du Sud",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Médina de Tunis, 1990",
        cle_original="originaux/x.mp4",
        empreinte_sha256="a" * 64,
        statut="en_preparation",
        options_ia=options or {"langues_sous_titres": ["fr", "ar"]},
    )
    db.add(archive)
    db.flush()
    sequence = Sequence(
        archive_id=archive.id, numero=1, debut_s=0, fin_s=30, statut="brouillon"
    )
    db.add(sequence)
    db.flush()
    for debut, texte in [(0.5, "Le marché ouvre."), (5.5, "Les marchands arrivent.")]:
        db.add(
            Segment(
                archive_id=archive.id,
                sequence_id=sequence.id,
                debut_s=debut,
                fin_s=debut + 4,
                texte=texte,
                langue="fr",
                confiance=0.9,
            )
        )
    db.flush()
    return archive, sequence


def test_sous_titres_simules_par_langue_a_verifier_et_non_relus(db):
    archive, sequence = _archive_decoupee(db)

    assert simulation.sous_titres_simules(db, archive.id) == 4

    lignes = db.query(SousTitre).filter_by(sequence_id=sequence.id).all()
    assert {s.langue for s in lignes} == {"fr", "ar"}
    assert all(s.a_verifier and not s.relu for s in lignes)
    fr = sorted((s for s in lignes if s.langue == "fr"), key=lambda s: s.debut_s)
    assert [s.texte for s in fr] == ["Le marché ouvre.", "Les marchands arrivent."]
    assert all("simulé" in s.texte for s in lignes if s.langue == "ar")


def test_relance_ne_touche_pas_aux_lignes_deja_relues(db):
    archive, sequence = _archive_decoupee(db)
    simulation.sous_titres_simules(db, archive.id)
    relue = db.query(SousTitre).filter_by(sequence_id=sequence.id, langue="fr").first()
    relue.relu, relue.texte = True, "Corrigée par l'archiveur."
    db.flush()

    simulation.sous_titres_simules(db, archive.id)

    db.refresh(relue)
    assert (relue.relu, relue.texte) == (True, "Corrigée par l'archiveur.")


def test_titre_et_prix_simules_sans_ecraser_ceux_de_l_archiveur(db):
    archive, sequence = _archive_decoupee(db)

    assert simulation.titres_simules(db, archive.id) == 1
    assert simulation.prix_simules(db, archive.id) == 1
    assert sequence.titre == "Le marché ouvre"
    assert "sans modèle d'IA" in sequence.description
    assert sequence.prix_documentaire_millimes == simulation.PRIX_SIMULE_MILLIMES
    assert sequence.statut == "brouillon"  # seule la signature publie (règle 9)

    sequence.titre, sequence.prix_documentaire_millimes = "Mon titre", 90_000
    assert simulation.titres_simules(db, archive.id) == 0
    assert simulation.prix_simules(db, archive.id) == 0
    assert (sequence.titre, sequence.prix_documentaire_millimes) == (
        "Mon titre",
        90_000,
    )


def test_les_etapes_simulees_ne_remplacent_les_vraies_que_sur_demande(monkeypatch):
    monkeypatch.setattr(settings, "modeles_simules", False)
    assert taches.etapes_executables() is taches.ETAPES_EXECUTABLES

    monkeypatch.setattr(settings, "modeles_simules", True)
    etapes = taches.etapes_executables()
    for nom in ("sous_titres", "titres", "prix"):
        assert etapes[nom] is taches.ETAPES_SIMULEES[nom]
    # Les autres étapes restent les vraies : l'original est toujours vérifié et haché.
    assert etapes["verification"] is taches.ETAPES_EXECUTABLES["verification"]
    assert etapes["decoupage"] is taches.ETAPES_EXECUTABLES["decoupage"]


def test_transcription_simulee_utilise_la_duree_du_fichier(monkeypatch):
    monkeypatch.setattr(settings, "modeles_simules", True)
    monkeypatch.setattr("pipelines.transcription._duree_media", lambda _chemin: 30.0)

    segments = transcrire("inutile.wav")

    assert len(segments) >= 4
    assert all(s.langue == "fr" for s in segments)
    assert segments[-1].fin_s <= 30.0


@pytest.mark.parametrize("duree", [1.0, 12.0])
def test_transcription_simulee_courte_reste_valide(monkeypatch, duree):
    monkeypatch.setattr(settings, "modeles_simules", True)
    monkeypatch.setattr("pipelines.transcription._duree_media", lambda _chemin: duree)
    assert transcrire("inutile.wav")
