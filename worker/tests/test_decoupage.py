"""Tests du découpage en séquences et des aperçus filigranés (P-03).

``decouper()`` est testée sans base, sans ffmpeg et sans PySceneDetect.
Les aperçus sont testés sur des vidéos générées par ffmpeg (``testsrc``, ``color``)
dans un dossier temporaire : aucune vidéo n'est dans le dépôt.
"""

from __future__ import annotations

import random
import shutil
import subprocess
import uuid
from pathlib import Path

import pytest

from pipelines.decoupage import (
    DUREE_MAX_S,
    DUREE_MIN_S,
    RAISON_DUREE_MAX,
    RAISON_FIN,
    TEXTE_FILIGRANE,
    ChangementSujet,
    SegmentParole,
    changements_de_sujet,
    creer_apercu,
    decouper,
    decouper_archive,
    empreinte_sha256,
    filtre_apercu,
    formater_timecode,
    sujets_de,
)

TOLERANCE = 0.01


def _seg(debut: float, fin: float, texte: str = "phrase") -> SegmentParole:
    return SegmentParole(debut_s=debut, fin_s=fin, texte=texte)


def _parole_continue(
    n: int, duree: float = 5.0, pause: float = 0.5
) -> list[SegmentParole]:
    """``n`` phrases de ``duree`` secondes, séparées par des pauses courtes."""
    return [
        _seg(
            round(i * (duree + pause), 2),
            round(i * (duree + pause) + duree, 2),
            f"phrase {i}",
        )
        for i in range(n)
    ]


def _parole_avec_pause(
    n: int = 70, a_partir_de: int = 40, pause: float = 3.0, ecart: float = 0.1
) -> list[SegmentParole]:
    """``n`` phrases de 5 s séparées de ``ecart`` s, plus une pause avant la phrase ``a_partir_de``.

    Avec les valeurs par défaut : 350 s, une seule pause de 3,1 s (de 199,9 à 203 s).
    """
    return [
        _seg(
            5.0 * i + (pause if i >= a_partir_de else 0.0),
            5.0 * i + (pause if i >= a_partir_de else 0.0) + 5.0 - ecart,
            f"phrase {i}",
        )
        for i in range(n)
    ]


def _verifier_invariants(sequences, segments, duree_totale):
    """Contiguïté, bornes de durée, aucune phrase coupée, une raison partout."""
    assert sequences[0].debut_s == 0
    assert sequences[-1].fin_s == pytest.approx(
        max([duree_totale] + [s.fin_s for s in segments])
    )
    for avant, apres in zip(sequences, sequences[1:], strict=False):
        assert avant.fin_s == apres.debut_s
    for seq in sequences:
        assert seq.raison_coupure
        if len(sequences) > 1:
            assert DUREE_MIN_S - TOLERANCE <= seq.duree_s <= DUREE_MAX_S + TOLERANCE
    for seq in sequences[:-1]:
        for seg in segments:
            assert not (seg.debut_s < seq.fin_s < seg.fin_s), (
                f"Coupure à {seq.fin_s} s au milieu de « {seg.texte} »"
            )
    ranges = [s for seq in sequences for s in seq.segments]
    for seq in sequences:
        for seg in seq.segments:
            assert seq.debut_s <= seg.debut_s and seg.fin_s <= seq.fin_s
    assert sorted(ranges, key=lambda s: s.debut_s) == sorted(
        segments, key=lambda s: s.debut_s
    )


# ---------------------------------------------------------------------------
# Bornes de durée
# ---------------------------------------------------------------------------


class TestBornesDeDuree:
    def test_archive_longue_toutes_les_sequences_entre_20_s_et_5_min(self):
        segs = _parole_continue(200, duree=5.0, pause=0.5)
        sequences = decouper(segs, [], segs[-1].fin_s)
        assert len(sequences) >= 4
        _verifier_invariants(sequences, segs, segs[-1].fin_s)

    def test_jamais_plus_de_5_min_meme_sans_pause(self):
        # Phrases de 4 s qui se touchent : aucune pause, aucune coupe visuelle.
        segs = _parole_continue(200, duree=4.0, pause=0.0)
        sequences = decouper(segs, [], segs[-1].fin_s)
        _verifier_invariants(sequences, segs, segs[-1].fin_s)
        assert RAISON_DUREE_MAX in {s.raison_coupure for s in sequences}

    def test_archive_plus_courte_que_20_s_une_seule_sequence(self):
        segs = [_seg(0, 5), _seg(6, 10), _seg(11, 15)]
        sequences = decouper(segs, [], 15.0)
        assert len(sequences) == 1
        assert sequences[0].duree_s == 15.0
        assert sequences[0].raison_coupure == RAISON_FIN

    def test_archive_de_moins_de_5_min_reste_entiere(self):
        # Pauses et plans ne suffisent pas à couper une scène de moins de 5 min.
        segs = [_seg(0, 100), _seg(103, 200), _seg(205, 280)]
        sequences = decouper(segs, [101.5, 150.0], 290.0)
        assert len(sequences) == 1
        assert sequences[0].fin_s == 290.0

    def test_la_derniere_sequence_ne_fait_pas_moins_de_20_s(self):
        # 310 s : une coupe à 5 min laisserait 10 s ; on doit couper plus tôt.
        segs = _parole_continue(62, duree=4.5, pause=0.5)
        sequences = decouper(segs, [], 310.0)
        assert len(sequences) == 2
        assert sequences[-1].duree_s >= DUREE_MIN_S
        _verifier_invariants(sequences, segs, 310.0)

    def test_archive_sans_parole_est_coupee_aussi(self):
        sequences = decouper([], [], 700.0)
        _verifier_invariants(sequences, [], 700.0)
        assert len(sequences) >= 3

    def test_sans_parole_pas_de_serie_de_sequences_de_20_s(self):
        # Un plan toutes les 10 s : on coupe sur le plan le plus proche du milieu.
        plans = [10.0 * k for k in range(1, 40)]
        sequences = decouper([], plans, 400.0)
        assert len(sequences) == 2
        assert sequences[0].fin_s == 160.0
        assert all(s.duree_s >= 100 for s in sequences)

    def test_archive_vide(self):
        assert decouper([], [], 0.0) == []

    @pytest.mark.parametrize("graine", range(40))
    def test_archives_aleatoires(self, graine):
        alea = random.Random(graine)
        segs, t = [], alea.uniform(0, 10)
        while t < 600:
            duree = alea.uniform(0.5, 15)
            segs.append(_seg(round(t, 2), round(t + duree, 2), f"phrase {len(segs)}"))
            t += duree + alea.choice([0, 0.2, 0.5, 1.0, 1.5, 3.0, 8.0])
        duree_totale = round(t + alea.uniform(0, 30), 2)
        plans = sorted(round(alea.uniform(0, duree_totale), 2) for _ in range(30))
        sequences = decouper(segs, plans, duree_totale)
        _verifier_invariants(sequences, segs, duree_totale)


# ---------------------------------------------------------------------------
# Où l'on coupe, et pourquoi
# ---------------------------------------------------------------------------


class TestCoupeSurPause:
    def test_coupe_dans_la_pause(self):
        segs = _parole_avec_pause(pause=1.6, ecart=0.5)  # pause de 2,1 s à 199,5 s
        sequences = decouper(segs, [], segs[-1].fin_s)
        assert len(sequences) == 2
        assert 199.5 <= sequences[0].fin_s <= 201.6
        assert sequences[0].raison_coupure == "pause de 2,1 s"

    def test_pause_trop_courte_n_est_pas_une_raison(self):
        segs = _parole_continue(70, duree=5.0, pause=1.0)
        sequences = decouper(segs, [], segs[-1].fin_s)
        assert all("pause" not in s.raison_coupure for s in sequences)

    def test_la_pause_passe_avant_le_changement_de_plan(self):
        segs = _parole_avec_pause()
        sequences = decouper(segs, [24.95], segs[-1].fin_s)
        assert sequences[0].raison_coupure.startswith("pause de")

    def test_coupe_sur_le_plan_quand_il_tombe_dans_la_pause(self):
        segs = _parole_avec_pause()  # pause de 199,9 à 203 s, milieu 201,45
        sequences = decouper(segs, [201.0, 202.5], segs[-1].fin_s)
        assert sequences[0].fin_s == 201.0  # le plan le plus proche du milieu
        assert sequences[0].raison_coupure == "pause de 3,1 s"


class TestCoupeSurPlan:
    def test_coupe_sur_changement_de_plan(self):
        segs = _parole_continue(70, duree=5.0, pause=0.5)
        # Plan entre la phrase 7 (fin à 43,5 s) et la phrase 8 (début à 44 s).
        sequences = decouper(segs, [43.75], segs[-1].fin_s)
        assert sequences[0].fin_s == 43.75
        assert sequences[0].raison_coupure == "changement de plan à 00:43"

    def test_plan_au_milieu_d_une_phrase_ignore(self):
        segs = [_seg(0, 30), _seg(30, 50)] + [
            _seg(50 + 30 * k, 80 + 30 * k) for k in range(10)
        ]
        sequences = decouper(segs, [40.0], 350.0)
        assert sequences[0].fin_s != 40.0
        assert sequences[0].raison_coupure == RAISON_DUREE_MAX

    def test_format_du_timecode(self):
        assert formater_timecode(42.9) == "00:42"
        assert formater_timecode(125) == "02:05"
        assert formater_timecode(3725) == "1:02:05"


class TestPasDeCoupeDansUnePhrase:
    def test_coupure_forcee_sur_une_fin_de_phrase(self):
        segs = _parole_continue(40, duree=10.0, pause=0.2)
        sequences = decouper(segs, [], segs[-1].fin_s)
        silences = list(
            zip([s.fin_s for s in segs], [s.debut_s for s in segs[1:]], strict=False)
        )
        for seq in sequences[:-1]:
            assert any(
                fin - TOLERANCE <= seq.fin_s <= debut + TOLERANCE
                for fin, debut in silences
            )
            assert seq.raison_coupure == RAISON_DUREE_MAX
        _verifier_invariants(sequences, segs, segs[-1].fin_s)

    def test_phrase_tres_longue_jamais_coupee(self):
        # Cas extrême : une phrase de 320 s. On dépasse 5 min plutôt que de la couper.
        segs = [_seg(0, 10), _seg(10, 330), _seg(330, 400)]
        sequences = decouper(segs, [], 400.0)
        for seq in sequences[:-1]:
            assert not any(s.debut_s < seq.fin_s < s.fin_s for s in segs)


def _deux_sujets(n_par_sujet: int = 6, pas: float = 5.0, silence: float = 0.6):
    """Phrases régulières : les ``n_par_sujet`` premières parlent d'un sujet, les autres d'un autre."""
    segments, vecteurs = [], []
    n = 2 * n_par_sujet
    for i in range(n):
        debut = i * pas
        segments.append(_seg(debut, debut + pas - silence, f"phrase {i}"))
        # Deux axes de sujet, plus un peu de ce qui est propre à chaque phrase.
        sujet = [1.0, 0.0] if i < n_par_sujet else [0.0, 1.0]
        vecteurs.append(sujet + [0.3 if j == i else 0.0 for j in range(n)])
    return segments, vecteurs


class TestChangementsDeSujet:
    def test_repere_le_changement_de_sujet_entre_deux_phrases(self):
        segments, vecteurs = _deux_sujets()
        sujets = changements_de_sujet(segments, vecteurs)
        assert len(sujets) == 1
        # Entre la 6e phrase (fin à 29,4 s) et la 7e (début à 30 s).
        assert sujets[0].debut_s == pytest.approx(29.4)
        assert sujets[0].fin_s == pytest.approx(30.0)

    def test_trop_peu_de_parole_aucun_changement(self):
        segments, vecteurs = _deux_sujets(n_par_sujet=3)
        assert changements_de_sujet(segments, vecteurs) == []

    def test_meme_sujet_partout_aucun_changement(self):
        segments = [_seg(5.0 * i, 5.0 * i + 4) for i in range(10)]
        assert changements_de_sujet(segments, [[1.0, 0.0]] * 10) == []

    def test_un_vecteur_par_phrase(self):
        with pytest.raises(ValueError):
            changements_de_sujet([_seg(0, 1)] * 6, [[1.0]] * 5)

    def test_le_changement_de_sujet_passe_avant_la_pause(self):
        segments, vecteurs = _deux_sujets()
        # Une longue pause de 3 s à 40 s, dans la même fenêtre que le changement de sujet.
        segments += [_seg(63.0, 70.0), _seg(73.0, 100.0)]
        sujets = changements_de_sujet(segments[:12], vecteurs)
        sequences = decouper(segments, [], 100.0, sujets)
        assert sequences[0].fin_s == pytest.approx(29.7)
        assert sequences[0].raison_coupure == "changement de sujet à 00:29"

    def test_sur_un_plan_s_il_tombe_dans_le_silence(self):
        segments, vecteurs = _deux_sujets()
        sujets = changements_de_sujet(segments, vecteurs)
        sequences = decouper(segments, [29.8], 60.0 + 30.0, sujets)
        assert sequences[0].fin_s == pytest.approx(29.8)

    def test_trop_pres_du_debut_ignore(self):
        # Une coupe à 9 s ferait une séquence de moins de 20 s : on n'y coupe pas.
        segments = [_seg(0, 9.0), _seg(9.5, 30.0), _seg(33.0, 90.0)]
        trop_tot = ChangementSujet(debut_s=9.0, fin_s=9.5, ressemblance=0.1)
        sequences = decouper(segments, [], 90.0, [trop_tot])
        assert len(sequences) == 1

    def test_coupe_sur_le_sujet_meme_sous_5_min(self):
        segments, vecteurs = _deux_sujets()
        sujets = changements_de_sujet(segments, vecteurs)
        sequences = decouper(segments, [], 60.0, sujets)
        assert len(sequences) == 2
        assert sequences[0].raison_coupure.startswith("changement de sujet à")

    def test_jamais_dans_une_phrase(self):
        segments, vecteurs = _deux_sujets()
        sujets = changements_de_sujet(segments, vecteurs)
        for seq in decouper(segments, [], 60.0, sujets):
            for seg in seq.segments:
                assert seq.debut_s - TOLERANCE <= seg.debut_s
                assert seg.fin_s <= seq.fin_s + TOLERANCE


class TestSujetsDe:
    def test_modele_absent_le_decoupage_continue(self):
        segments, _ = _deux_sujets()

        def en_panne(_textes):
            raise OSError("modèle introuvable")

        sujets, avertissement = sujets_de(segments, en_panne)
        assert sujets == []
        assert avertissement == "changements de sujet non repérés (OSError)"

    def test_peu_de_parole_le_modele_n_est_pas_charge(self):
        appels = []
        sujets, avertissement = sujets_de(
            [_seg(0, 1), _seg(2, 3)], lambda t: appels.append(t) or []
        )
        assert (sujets, avertissement, appels) == ([], None, [])

    def test_vecteurs_du_texte_de_chaque_phrase(self):
        segments, vecteurs = _deux_sujets()
        recus = []

        def vectoriseur(textes):
            recus.extend(textes)
            return vecteurs

        sujets, avertissement = sujets_de(segments, vectoriseur)
        assert recus == [f"phrase {i}" for i in range(12)]
        assert len(sujets) == 1 and avertissement is None


class TestRaisons:
    def test_chaque_sequence_a_une_raison_en_francais(self):
        segs = _parole_avec_pause(n=140)
        sequences = decouper(segs, [79.0, 80.2, 400.0], segs[-1].fin_s + 10)
        raisons = [s.raison_coupure for s in sequences]
        assert raisons[-1] == RAISON_FIN
        for raison in raisons:
            assert raison.startswith(
                ("pause de", "changement de plan à", RAISON_DUREE_MAX, RAISON_FIN)
            ), raison
            assert len(raison) <= 100  # colonne raison_coupure

    def test_segments_rattaches_a_leur_sequence(self):
        segs = _parole_avec_pause()  # coupe dans la pause, entre la phrase 39 et la 40
        sequences = decouper(segs, [], segs[-1].fin_s)
        assert [s.texte for s in sequences[0].segments] == [
            f"phrase {i}" for i in range(40)
        ]
        assert [s.texte for s in sequences[1].segments] == [
            f"phrase {i}" for i in range(40, 70)
        ]


# ---------------------------------------------------------------------------
# Aperçu filigrané (ffmpeg)
# ---------------------------------------------------------------------------

AVEC_FFMPEG = pytest.mark.skipif(
    not (shutil.which("ffmpeg") and shutil.which("ffprobe")),
    reason="ffmpeg absent",
)


def test_le_filtre_porte_le_filigrane_et_limite_a_480p():
    filtre = filtre_apercu()
    assert f"text='{TEXTE_FILIGRANE}'" in filtre
    assert "scale=-2:min(480\\,ih)" in filtre


def _video(chemin: Path, source: str, duree: int, avec_son: bool = True) -> str:
    entrees = ["-f", "lavfi", "-i", f"{source}:duration={duree}"]
    if avec_son:
        entrees += ["-f", "lavfi", "-i", f"sine=frequency=440:duration={duree}"]
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *entrees, "-c:v", "libx264"]
        + (["-c:a", "aac"] if avec_son else [])
        + ["-pix_fmt", "yuv420p", str(chemin)],
        check=True,
        capture_output=True,
    )
    return str(chemin)


def _sonder(chemin: str, entrees: str, flux: str = "v:0") -> list[str]:
    resultat = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", flux]
        + ["-show_entries", entrees, "-of", "default=nw=1:nk=1", chemin],
        capture_output=True,
        text=True,
        check=True,
    )
    return resultat.stdout.split()


@AVEC_FFMPEG
class TestApercu:
    def test_apercu_480p_au_plus_et_vignette(self, tmp_path):
        original = _video(tmp_path / "hd.mp4", "testsrc=size=1920x1080:rate=25", 6)
        apercu, vignette = creer_apercu(original, 1.0, 5.0, str(tmp_path))

        largeur, hauteur = map(int, _sonder(apercu, "stream=width,height"))
        assert hauteur == 480 and largeur % 2 == 0
        assert float(_sonder(apercu, "format=duration")[0]) == pytest.approx(4, abs=0.2)
        debit = int(_sonder(apercu, "format=bit_rate")[0])
        assert debit < 1_500_000
        assert int(_sonder(vignette, "stream=height")[0]) <= 480

    def test_source_plus_petite_n_est_pas_agrandie(self, tmp_path):
        original = _video(tmp_path / "petit.mp4", "testsrc=size=320x240:rate=25", 3)
        apercu, _ = creer_apercu(original, 0.0, 2.0, str(tmp_path))
        assert int(_sonder(apercu, "stream=height")[0]) == 240

    def test_le_filigrane_est_incruste(self, tmp_path):
        # Source toute noire : les seuls pixels clairs de l'aperçu viennent du filigrane.
        original = _video(
            tmp_path / "noir.mp4", "color=c=black:size=1280x720:rate=25", 3
        )
        apercu, _ = creer_apercu(original, 0.0, 2.0, str(tmp_path))
        image = subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-ss", "1", "-i", apercu]
            + ["-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
            capture_output=True,
            check=True,
        ).stdout
        assert len(image) % 480 == 0  # une image de 480 lignes
        assert sum(1 for p in image if p > 150) > 500

    def test_l_original_n_est_pas_modifie(self, tmp_path):
        original = _video(tmp_path / "original.mp4", "testsrc=size=640x480:rate=25", 5)
        avant = empreinte_sha256(original)
        sortie = tmp_path / "derives"
        sortie.mkdir()
        creer_apercu(original, 0.0, 4.0, str(sortie), prefixe="p03")
        assert empreinte_sha256(original) == avant

    def test_un_derive_ne_peut_pas_ecraser_l_original(self, tmp_path):
        original = _video(tmp_path / "x_apercu.mp4", "testsrc=size=320x240:rate=25", 2)
        avant = empreinte_sha256(original)
        with pytest.raises(ValueError, match="règle 2"):
            creer_apercu(original, 0.0, 1.0, str(tmp_path), prefixe="x")
        assert empreinte_sha256(original) == avant


# ---------------------------------------------------------------------------
# Tâche complète, avec la base
# ---------------------------------------------------------------------------


def _archive(db, duree_s: float, empreinte: str):
    from app.models import Archive, Utilisateur

    archiveur = Utilisateur(
        email=f"arch-{uuid.uuid4().hex[:8]}@exemple.tn",
        nom="Fonds P-03",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Archive P-03",
        cle_original="originaux/p03.mp4",
        empreinte_sha256=empreinte,
        duree_s=duree_s,
    )
    db.add(archive)
    db.flush()
    return archive


def _deux_sujets_en_base(textes: list[str]) -> list[list[float]]:
    """Vectoriseur de test : « marché … » sur un axe, « mariage … » sur l'autre."""
    n = len(textes)
    return [
        ([1.0, 0.0] if t.startswith("marché") else [0.0, 1.0])
        + [0.3 if j == i else 0.0 for j in range(n)]
        for i, t in enumerate(textes)
    ]


def _phrases(db, archive_id):
    from app.models import Segment

    # 10 phrases de 7 s : les 5 premières (le marché), les 5 suivantes (le mariage).
    for debut, fin, texte in [
        (7.4 * i, 7.4 * i + 7.0, f"{'marché' if i < 5 else 'mariage'} {i}")
        for i in range(10)
    ]:
        db.add(
            Segment(
                archive_id=archive_id,
                debut_s=debut,
                fin_s=fin,
                texte=texte,
                langue="fr",
                confiance=0.9,
            )
        )
    db.flush()


@AVEC_FFMPEG
class TestDecouperArchive:
    def test_cree_les_sequences_brouillon_et_les_derives(self, db, tmp_path):
        from app.models import Journal, Segment, Sequence, TachePreparation
        from sqlalchemy import select

        original = _video(tmp_path / "archive.mp4", "testsrc=size=640x360:rate=10", 75)
        empreinte = empreinte_sha256(original)
        archive = _archive(db, 75.0, empreinte)
        _phrases(db, archive.id)

        envois: list[tuple[str, str, str]] = []
        nb = decouper_archive(
            db,
            archive.id,
            original,
            envoyer=lambda chemin, cle, type_: envois.append((chemin, cle, type_)),
            detecteur=lambda _chemin: [],
            vectoriseur=_deux_sujets_en_base,
        )

        sequences = db.scalars(
            select(Sequence)
            .where(Sequence.archive_id == archive.id)
            .order_by(Sequence.numero)
        ).all()
        assert nb == len(sequences) == 2
        assert [s.statut for s in sequences] == ["brouillon", "brouillon"]
        # Entre « marché 4 » (fin à 36,6 s) et « mariage 5 » (début à 37 s).
        assert sequences[0].raison_coupure == "changement de sujet à 00:36"
        assert sequences[0].fin_s == pytest.approx(36.8)
        assert sequences[1].raison_coupure == RAISON_FIN
        assert sequences[0].cle_apercu == f"{archive.id}/sequences/0001/apercu.mp4"
        assert sequences[1].cle_vignette == f"{archive.id}/sequences/0002/vignette.jpg"
        assert [e[2] for e in envois] == ["video/mp4", "image/jpeg"] * 2

        segments = db.scalars(
            select(Segment).where(Segment.archive_id == archive.id)
        ).all()
        par_sequence = {s.texte: s.sequence_id for s in segments}
        assert {par_sequence[f"marché {i}"] for i in range(5)} == {sequences[0].id}
        assert {par_sequence[f"mariage {i}"] for i in range(5, 10)} == {sequences[1].id}

        tache = db.scalars(
            select(TachePreparation).where(
                TachePreparation.archive_id == archive.id,
                TachePreparation.etape == "decoupage",
            )
        ).one()
        assert (tache.statut, tache.progression) == ("terminee", 100)
        assert db.scalars(select(Journal).where(Journal.action == "decoupage")).first()
        assert empreinte_sha256(original) == empreinte

    def test_echec_ne_laisse_aucune_sequence(self, db, tmp_path):
        from app.models import Sequence, TachePreparation
        from sqlalchemy import select

        original = _video(tmp_path / "archive.mp4", "testsrc=size=320x240:rate=10", 75)
        archive = _archive(db, 75.0, empreinte_sha256(original))
        _phrases(db, archive.id)

        def envoyer_en_panne(*_args):
            raise ConnectionError("MinIO injoignable")

        with pytest.raises(ConnectionError):
            decouper_archive(
                db,
                archive.id,
                original,
                envoyer=envoyer_en_panne,
                detecteur=lambda _chemin: [],
                vectoriseur=_deux_sujets_en_base,
            )
        assert not db.scalars(
            select(Sequence).where(Sequence.archive_id == archive.id)
        ).all()
        tache = db.scalars(
            select(TachePreparation).where(
                TachePreparation.archive_id == archive.id,
                TachePreparation.etape == "decoupage",
            )
        ).one()
        assert tache.statut == "echouee"
        assert "MinIO injoignable" in tache.message

    def test_refuse_un_fichier_qui_n_est_pas_l_original(self, db, tmp_path):
        original = _video(tmp_path / "autre.mp4", "testsrc=size=320x240:rate=10", 3)
        archive = _archive(db, 3.0, "a" * 64)
        with pytest.raises(RuntimeError, match="empreinte"):
            decouper_archive(
                db,
                archive.id,
                original,
                envoyer=lambda *_: None,
                detecteur=lambda _: [],
            )

    def test_archive_introuvable(self, db):
        with pytest.raises(ValueError, match="introuvable"):
            decouper_archive(db, uuid.uuid4(), "inutile.mp4")
