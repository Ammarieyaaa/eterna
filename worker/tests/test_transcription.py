"""Transcription (P-02) avec un faster-whisper simulé : aucun modèle, aucun réseau."""

import itertools
import math
import os
import shutil
import subprocess
import uuid
from types import SimpleNamespace

import pytest
from app.models import Archive, Journal, Segment, TachePreparation, Utilisateur
from sqlalchemy import select

from pipelines import transcription
from pipelines.transcription import (
    MotIncertain,
    SegmentTranscrit,
    confiance,
    enregistrer_segments,
    transcrire,
    transcrire_archive,
)


def _mot(texte: str, probabilite: float = 0.9) -> SimpleNamespace:
    return SimpleNamespace(word=texte, probability=probabilite)


def _segment(debut, fin, mots, avg_logprob=-0.2) -> SimpleNamespace:
    return SimpleNamespace(
        start=debut,
        end=fin,
        text="".join(m.word for m in mots),
        avg_logprob=avg_logprob,
        words=mots,
    )


class ModeleSimule:
    """Imite `WhisperModel.transcribe` et garde les options reçues."""

    def __init__(self, segments, langue="fr"):
        self.segments = segments
        self.langue = langue
        self.options = None

    def transcribe(self, audio, **options):
        self.options = options
        return iter(self.segments), SimpleNamespace(language=self.langue)


CHARGER_AUDIO_REEL = transcription.charger_audio


@pytest.fixture(autouse=True)
def sans_decodage(monkeypatch):
    """Les fichiers des tests sont fictifs : le décodage ffmpeg est court-circuité."""
    monkeypatch.setattr(transcription, "charger_audio", lambda chemin: chemin)


# --- Conversion ------------------------------------------------------------


def test_confiance_est_exp_avg_logprob_bornee():
    assert confiance(0.0) == 1.0
    assert confiance(-0.5) == round(math.exp(-0.5), 3)
    assert confiance(0.3) == 1.0  # jamais au-dessus de 1
    assert 0.0 <= confiance(-50) < 0.001


def test_mots_incertains_et_leur_position():
    modele = ModeleSimule(
        [
            _segment(
                0.0,
                2.0,
                [
                    _mot(" Ça"),
                    _mot(" faisait", 0.3),
                    _mot(" trois"),
                    _mot(" jours", 0.42),
                ],
            )
        ]
    )
    [segment] = transcrire("film.mp4", modele=modele)

    assert segment.texte == "Ça faisait trois jours"
    assert segment.mots_incertains == [
        MotIncertain(mot="faisait", debut=3, fin=10, probabilite=0.3),
        MotIncertain(mot="jours", debut=17, fin=22, probabilite=0.42),
    ]
    for m in segment.mots_incertains:
        assert segment.texte[m.debut : m.fin] == m.mot


def test_options_transmises_a_whisper():
    modele = ModeleSimule([_segment(0, 1, [_mot(" Salut")])])
    transcrire("film.mp4", langue="fr", modele=modele)
    assert modele.options == {
        "language": "fr",
        "vad_filter": True,
        "word_timestamps": True,
    }


def test_langue_detectee_si_absente():
    modele = ModeleSimule([_segment(0, 1, [_mot(" Bonjour")])], langue="fr")
    [segment] = transcrire("film.mp4", modele=modele)
    assert modele.options["language"] is None
    assert segment.langue == "fr"


def test_derja_demandee_en_arabe_a_whisper_et_gardee_en_base():
    modele = ModeleSimule([_segment(0, 1, [_mot(" عسلامة")])], langue="ar")
    [segment] = transcrire("film.mp4", langue="derja", modele=modele)
    assert modele.options["language"] == "ar"
    assert segment.langue == "derja"


# --- Timecodes -------------------------------------------------------------


def test_timecodes_croissants_sans_chevauchement():
    modele = ModeleSimule(
        [
            _segment(0.0, 2.5, [_mot(" Un")]),
            _segment(2.0, 4.0, [_mot(" deux")]),  # chevauche le précédent
            _segment(3.9, 3.95, [_mot(" trois")]),  # finit avant la fin précédente
            _segment(6.0, 8.0, [_mot(" quatre")]),
        ]
    )
    segments = transcrire("film.mp4", modele=modele)

    assert [s.texte for s in segments] == ["Un", "deux", "trois", "quatre"]
    for precedent, suivant in itertools.pairwise(segments):
        assert suivant.debut_s >= precedent.fin_s
    for s in segments:
        assert s.fin_s >= s.debut_s


def test_segments_vides_ignores():
    modele = ModeleSimule([_segment(0, 1, [_mot(" ")]), _segment(1, 2, [_mot(" Oui")])])
    assert [s.texte for s in transcrire("film.mp4", modele=modele)] == ["Oui"]


# --- Modèle ----------------------------------------------------------------


def test_modele_derja_choisi_seulement_s_il_est_configure(monkeypatch):
    monkeypatch.setattr(transcription.settings, "whisper_modele", "small")
    monkeypatch.setattr(transcription.settings, "whisper_modele_derja", "")
    assert transcription.nom_modele("derja") == "small"
    monkeypatch.setattr(transcription.settings, "whisper_modele_derja", "derja-ct2")
    assert transcription.nom_modele("derja") == "derja-ct2"
    assert transcription.nom_modele("fr") == "small"


def test_modele_charge_une_fois_et_hors_ligne(monkeypatch):
    appels = []

    class WhisperSimule:
        def __init__(self, nom, **options):
            appels.append((nom, options))

    import sys

    monkeypatch.setitem(
        sys.modules, "faster_whisper", SimpleNamespace(WhisperModel=WhisperSimule)
    )
    transcription.charger_modele.cache_clear()
    try:
        premier = transcription.charger_modele("small")
        second = transcription.charger_modele("small")
    finally:
        transcription.charger_modele.cache_clear()

    assert premier is second
    assert len(appels) == 1
    nom, options = appels[0]
    assert nom == "small"
    # Règle 5 : jamais de téléchargement pendant une transcription.
    assert options["local_files_only"] is True
    assert options["device"] == "cpu"
    assert options["compute_type"] == "int8"


# --- Base de données ---------------------------------------------------------


def _archive(db) -> Archive:
    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.tn",
        nom="Fonds Mémoire du Sud",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Médina de Tunis, 1990",
        cle_original="originaux/medina.mp4",
        empreinte_sha256="0" * 64,
    )
    db.add(archive)
    db.flush()
    return archive


def test_segments_enregistres_rattaches_a_l_archive_et_non_relus(db):
    archive = _archive(db)
    segments = [
        SegmentTranscrit(
            0.0,
            2.0,
            "Ça faisait trois jours",
            "fr",
            0.81,
            [MotIncertain("faisait", 3, 10, 0.3)],
        ),
        SegmentTranscrit(2.0, 4.0, "qu'il neigeait", "fr", 0.92),
    ]
    enregistrer_segments(db, archive.id, segments)

    lignes = db.scalars(
        select(Segment)
        .where(Segment.archive_id == archive.id)
        .order_by(Segment.debut_s)
    ).all()
    assert [s.texte for s in lignes] == ["Ça faisait trois jours", "qu'il neigeait"]
    # Règle 6 : pas encore de séquence, donc aucune validation possible.
    assert all(s.sequence_id is None for s in lignes)
    assert lignes[0].confiance == 0.81
    assert lignes[0].mots_incertains == [
        {"mot": "faisait", "debut": 3, "fin": 10, "probabilite": 0.3}
    ]


def test_relance_remplace_la_transcription_non_decoupee(db):
    archive = _archive(db)
    enregistrer_segments(db, archive.id, [SegmentTranscrit(0, 1, "ancien", "fr", 0.5)])
    enregistrer_segments(db, archive.id, [SegmentTranscrit(0, 1, "nouveau", "fr", 0.9)])
    textes = db.scalars(
        select(Segment.texte).where(Segment.archive_id == archive.id)
    ).all()
    assert textes == ["nouveau"]


def test_tache_complete_journalisee(db):
    archive = _archive(db)
    modele = ModeleSimule(
        [_segment(0, 1, [_mot(" Bonjour")]), _segment(1, 2, [_mot(" Tunis")])]
    )

    assert (
        transcrire_archive(db, archive.id, "film.mp4", langue="fr", modele=modele) == 2
    )

    tache = db.scalars(
        select(TachePreparation).where(TachePreparation.archive_id == archive.id)
    ).one()
    assert (tache.etape, tache.statut, tache.progression) == (
        "transcription",
        "terminee",
        100,
    )
    ligne = db.scalars(
        select(Journal)
        .where(Journal.objet_id == str(archive.id))
        .order_by(Journal.id.desc())
    ).first()
    assert ligne.action == "transcription"
    assert ligne.acteur == "ia"
    assert ligne.details["relue"] is False


def test_echec_marque_la_tache_echouee(db):
    archive = _archive(db)

    class ModeleEnPanne:
        def transcribe(self, audio, **options):
            raise RuntimeError("fichier illisible")

    with pytest.raises(RuntimeError):
        transcrire_archive(db, archive.id, "film.mp4", modele=ModeleEnPanne())

    tache = db.scalars(
        select(TachePreparation).where(TachePreparation.archive_id == archive.id)
    ).one()
    assert tache.statut == "echouee"
    assert "fichier illisible" in tache.message


# --- Vrai modèle (optionnel) -------------------------------------------------


@pytest.mark.lent
def test_vrai_modele_sur_un_fichier():
    """Lancer avec TRANSCRIPTION_FICHIER_TEST=<audio> et le modèle déjà téléchargé."""
    chemin = os.environ.get("TRANSCRIPTION_FICHIER_TEST")
    if not chemin:
        pytest.skip("TRANSCRIPTION_FICHIER_TEST n'est pas définie.")
    segments = transcrire(chemin)
    assert segments
    for precedent, suivant in itertools.pairwise(segments):
        assert suivant.debut_s >= precedent.fin_s


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg nécessaire")
def test_decodage_ffmpeg_16khz_mono(tmp_path):
    """Vrai décodage : une seconde de son → ~16 000 échantillons entre -1 et 1."""
    chemin = tmp_path / "bip.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "sine=frequency=440:duration=1",
            "-ac",
            "2",
            "-ar",
            "44100",
            str(chemin),
        ],
        check=True,
        capture_output=True,
    )
    signal = CHARGER_AUDIO_REEL(str(chemin))
    assert str(signal.dtype) == "float32"
    assert abs(len(signal) - 16000) < 1600
    assert float(abs(signal).max()) <= 1.0
    assert float(abs(signal).max()) > 0.05
