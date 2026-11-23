"""Moteur LinTO pour la derja (PX-08), avec un Vosk simulé : aucun modèle, aucun réseau."""

import json
import math

import numpy as np
import pytest

import taches
from pipelines import transcription
from pipelines import transcription_linto as linto


def _mot(mot, debut, fin, conf=0.9):
    return {"word": mot, "start": debut, "end": fin, "conf": conf}


class ReconnaisseurSimule:
    def __init__(self, resultats):
        self.resultats, self.recu = list(resultats), []

    def AcceptWaveform(self, octets):
        self.recu.append(octets)
        return len(self.resultats) > 1

    def Result(self):
        return json.dumps({"result": self.resultats.pop(0)})

    def FinalResult(self):
        mots = self.resultats.pop(0) if self.resultats else []
        return json.dumps({"result": mots} if mots else {"text": ""})


@pytest.fixture
def moteur():
    def _moteur(*resultats):
        modele = object.__new__(linto.ModeleLinto)
        reconnaisseur = ReconnaisseurSimule(resultats)
        modele._reconnaisseur = lambda: reconnaisseur
        return modele, reconnaisseur

    return _moteur


def test_coupe_aux_pauses_et_aux_passages_trop_longs_sans_perdre_un_mot():
    mots = [_mot("a", 0, 1), _mot("b", 1.1, 2), _mot("c", 3.5, 4)]
    mots += [_mot(f"m{i}", 4 + i, 5 + i) for i in range(10)]
    passages = linto.decouper(mots)
    assert [m["word"] for p in passages for m in p] == [m["word"] for m in mots]
    assert [m["word"] for m in passages[0]] == ["a", "b"]  # pause de 1,5 s
    assert all(p[-1]["end"] - p[0]["start"] <= linto.PASSAGE_MAX_S for p in passages)


def test_memes_segments_que_whisper_mots_incertains_compris(moteur, monkeypatch):
    modele, _ = moteur(
        [_mot("نحب", 0.1, 0.5), _mot("le", 0.5, 0.7, 0.3), _mot("marché", 0.7, 1.1)],
        [_mot("برشا", 3.0, 3.4)],
    )
    monkeypatch.setattr(
        transcription, "charger_audio", lambda _: np.zeros(16000, dtype=np.float32)
    )
    premier, second = transcription.transcrire("son.wav", "derja", modele)
    assert premier.texte == "نحب le marché" and second.texte == "برشا"
    assert (premier.debut_s, premier.fin_s, premier.langue) == (0.1, 1.1, "derja")
    [incertain] = premier.mots_incertains
    assert premier.texte[incertain.debut : incertain.fin] == "le"
    assert premier.confiance == pytest.approx(0.7, abs=1e-3)


def test_le_son_est_rendu_a_vosk_en_entiers_16_bits_identiques(moteur):
    modele, reconnaisseur = moteur([])
    entiers = np.array([-32768, -12345, 0, 1, 32767], dtype=np.int16)
    list(modele.transcribe(entiers.astype(np.float32) / 32768.0)[0])
    assert b"".join(reconnaisseur.recu) == entiers.tobytes()


def test_rien_de_dit_aucun_segment(moteur):
    modele, _ = moteur([])
    assert list(modele.transcribe(np.zeros(8000, dtype=np.float32))[0]) == []
    assert linto.segment([_mot("x", 0, 1, 0.0)]).avg_logprob == math.log(1e-6)


def test_desactive_par_defaut_rien_ne_change(monkeypatch):
    monkeypatch.setattr(transcription.settings, "linto_derja", False)
    monkeypatch.setattr(transcription.settings, "whisper_modele", "small")
    monkeypatch.setattr(transcription.settings, "whisper_modele_derja", "")
    assert transcription.nom_modele("derja") == "small"
    assert taches.langue_transcription(["derja", "ar"]) is None
    assert taches.langue_transcription(["fr"]) == "fr"


def test_active_seulement_pour_la_derja(monkeypatch):
    monkeypatch.setattr(transcription.settings, "linto_derja", True)
    monkeypatch.setattr(transcription.settings, "whisper_modele", "small")
    assert transcription.nom_modele("derja") == linto.MODELE
    for autre in ("fr", "ar", "en", None):
        assert transcription.nom_modele(autre) == "small"
    assert taches.langue_transcription(["derja", "ar"]) == "derja"
    # Derja et français : sans savoir qui domine, on laisse Whisper détecter.
    assert taches.langue_transcription(["derja", "fr"]) is None
    assert taches.langue_transcription(["ar", "fr"]) is None
    assert taches.langue_transcription(["ar"]) == "ar"
    assert taches.langue_transcription([]) is None


def test_modele_absent_message_en_francais(tmp_path):
    with pytest.raises(RuntimeError, match="LINTO_DERJA=false"):
        linto.ModeleLinto(tmp_path)


def test_telechargement_refuse_une_empreinte_inattendue(tmp_path, monkeypatch):
    faux = tmp_path / "faux.zip"
    faux.write_bytes(b"pas le modele")
    import huggingface_hub

    monkeypatch.setattr(huggingface_hub, "hf_hub_download", lambda *a, **k: str(faux))
    monkeypatch.setattr(linto.settings, "dossier_modeles", str(tmp_path / "modeles"))
    with pytest.raises(RuntimeError, match="Empreinte"):
        linto.telecharger()
    assert not linto.dossier_modele().exists()
