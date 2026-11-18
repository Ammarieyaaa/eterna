"""Tests de la mesure M-01 : normalisation du texte, corpus, score (sans modèle ni audio)."""

from pathlib import Path

import mesure_wer as m
import pytest


@pytest.mark.parametrize(
    ("brut", "attendu"),
    [
        # minuscules et ponctuation française
        ("Bonjour, l'Archive : « Télévision » !", "bonjour l archive télévision"),
        # ponctuation arabe (، ؟ ؛) et espaces en trop
        ("شنوة   هذا ؟ باهي، ماشي؛", "شنوه هذا باهي ماشي"),
        # tachkil et tatwil retirés
        ("مَرْحَبًا بِيكُمْ", "مرحبا بيكم"),
        ("بـــاهي", "باهي"),
        # variantes de l'alif, alif maqsura et ta marbuta unifiées
        ("أرشيف إذاعة آخر", "ارشيف اذاعه اخر"),
        ("على", "علي"),
        # chiffres arabes orientaux et persans écrits en chiffres latins
        ("عام ١٩٦٢ و۱۰", "عام 1962 و10"),
        # annotations entre crochets ignorées
        ("[rires] ويني [inaudible] الكاسات", "ويني الكاسات"),
        # mélange derja et français (code-switching)
        ("الـ archive متاع la télé", "ال archive متاع la télé"),
    ],
)
def test_normaliser(brut, attendu):
    assert m.normaliser(brut) == attendu


def test_normaliser_identique_pour_reference_et_modele():
    assert m.normaliser("Ça va ? ١٠ دقايق") == m.normaliser("ça va 10 دقايق")


def test_corpus_associe_audio_et_reference(tmp_path: Path):
    (tmp_path / "a.wav").write_bytes(b"")
    (tmp_path / "a.txt").write_text("ويني الكاسات", encoding="utf-8")
    (tmp_path / "notes.md").write_text("ignoré", encoding="utf-8")
    extraits = m.lire_corpus(tmp_path)
    assert [(e.nom, e.reference) for e in extraits] == [("a", "ويني الكاسات")]


def test_corpus_refuse_un_audio_sans_reference(tmp_path: Path):
    (tmp_path / "a.wav").write_bytes(b"")
    with pytest.raises(SystemExit, match="sans référence"):
        m.lire_corpus(tmp_path)


def test_corpus_refuse_une_reference_vide(tmp_path: Path):
    (tmp_path / "a.wav").write_bytes(b"")
    (tmp_path / "a.txt").write_text(" [rires] … ", encoding="utf-8")
    with pytest.raises(SystemExit, match="vide"):
        m.lire_corpus(tmp_path)


def test_aucun_enregistrement_dans_le_depot():
    with pytest.raises(SystemExit, match="dans le dépôt"):
        m.lire_corpus(m.DEPOT / "notebooks")
    with pytest.raises(SystemExit, match="dans le dépôt"):
        m.verifier_hors_depot(m.DEPOT / "docs" / "sortie", "Le dossier de sortie")


def test_score_sur_tout_le_corpus():
    pytest.importorskip("jiwer")
    # 1 substitution sur 4 mots, puis 0 erreur sur 2 mots : 1/6, et non la moyenne 1/8.
    score = m.scorer(
        ["ويني الكاسات يا ولدي", "باهي برشا"], ["ويني الكاسات يا بنتي", "باهي برشا"]
    )
    assert score["wer"] == pytest.approx(1 / 6)
    assert (score["substitutions"], score["suppressions"], score["insertions"]) == (
        1,
        0,
        0,
    )
    assert score["mots_reference"] == 6


def test_score_apres_normalisation():
    pytest.importorskip("jiwer")
    assert m.scorer(["Bonjour, l'archive !"], ["bonjour l archive"])["wer"] == 0


def test_evaluer_chronometre_et_detaille(tmp_path: Path):
    pytest.importorskip("jiwer")
    extraits = [m.Extrait("a", tmp_path / "a.wav", "ويني الكاسات")]
    audios = {"a": b"\x00\x00" * m.FREQUENCE * 2}  # 2 s de silence
    resultat = m.evaluer("factice", lambda _a, _b: "ويني الكاسات", extraits, audios)
    assert resultat.wer == 0
    assert resultat.duree_audio_s == 2
    assert resultat.par_extrait[0]["texte"] == "ويني الكاسات"


def test_tableau_ecrit_a_la_francaise_et_signale_un_corpus_court():
    r = m.Resultat(
        "LinTO linagora/linto-asr-ar-tn-0.1 (Vosk)",
        0.375,
        0.25,
        3,
        1,
        2,
        16,
        12.0,
        60.0,
    )
    texte = m.tableau(
        [r],
        {"cpu": "CPU", "ram": "8 Go", "gpu": "aucun", "systeme": "Linux"},
        "2026-11-19",
    )
    assert "linto-asr-ar-tn-0.1" in texte  # le point du nom du modèle n'est pas touché
    assert "| 37,5 % | 25,0 % |" in texte
    assert "0,20 s" in texte
    assert "Attention" in texte


def test_aide():
    with pytest.raises(SystemExit) as fin:
        m.arguments(["--help"])
    assert fin.value.code == 0


def test_trouve_le_dossier_du_modele_vosk(tmp_path: Path):
    modele = tmp_path / "linto" / "vosk-model-tn"
    (modele / "am").mkdir(parents=True)
    (modele / "conf").mkdir()
    assert m.dossier_modele_vosk(tmp_path / "linto") == modele
    with pytest.raises(SystemExit, match="Aucun modèle Vosk"):
        m.dossier_modele_vosk(tmp_path / "linto" / "vosk-model-tn" / "am")
