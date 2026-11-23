"""Sous-titres traduits (P-04) avec un traducteur simulé : aucun modèle, aucun réseau."""

import re
import uuid

import pytest
from app.models import Archive, Journal, Segment, Sequence, SousTitre, Utilisateur
from sqlalchemy import select

from pipelines import sous_titres
from pipelines.sous_titres import (
    LONGUEUR_LIGNE,
    couper_en_lignes,
    exporter_srt,
    exporter_vtt,
    generer_sous_titres,
    mettre_en_forme,
)


class TraducteurSimule:
    """« texte » → « [en] texte » : on voit ce qui a été traduit, et vers quoi."""

    def __init__(self) -> None:
        self.appels: list[tuple[list[str], str, str]] = []

    def traduire(self, textes, source, cible):
        self.appels.append((list(textes), source, cible))
        return [f"[{cible}] {t}" for t in textes]


# --- Mise en forme -------------------------------------------------------------------


def test_lignes_de_42_caracteres_au_plus_coupees_entre_les_mots():
    texte = (
        "Je dis donc que Tasso a été maire de Marseille pendant une période "
        "assez délicate, celle qui avait la crise."
    )
    lignes = couper_en_lignes(texte)
    assert all(len(ligne) <= LONGUEUR_LIGNE for ligne in lignes)
    assert " ".join(lignes) == texte  # aucun mot perdu ni coupé


def test_mot_trop_long_coupe_net():
    lignes = couper_en_lignes("a" * 100)
    assert [len(ligne) for ligne in lignes] == [42, 42, 16]


def test_deux_lignes_au_plus_et_une_seconde_minimum():
    texte = " ".join(["parole"] * 40)  # ~280 caractères → plusieurs sous-titres
    resultat = mettre_en_forme(texte, 10.0, 12.0)
    assert len(resultat) > 1
    for ligne in resultat:
        assert len(ligne.texte.split("\n")) <= 2
        assert all(len(x) <= LONGUEUR_LIGNE for x in ligne.texte.split("\n"))
        assert ligne.fin_s - ligne.debut_s >= 1.0 - 1e-9
    # Les sous-titres se suivent sans se chevaucher.
    for a, b in zip(resultat, resultat[1:], strict=False):
        assert b.debut_s == pytest.approx(a.fin_s)
    assert resultat[0].debut_s == 10.0


def test_texte_vide():
    assert mettre_en_forme("   ", 0, 2) == []


# --- Base de données -------------------------------------------------------------------


def _archive(db, *, options, langues=("fr",)) -> tuple[Archive, Sequence]:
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
        titre="Témoignage",
        langues=list(langues),
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="en_preparation",
        options_ia=options,
    )
    db.add(archive)
    db.flush()
    sequence = Sequence(archive_id=archive.id, numero=1, debut_s=100.0, fin_s=120.0)
    db.add(sequence)
    db.flush()
    return archive, sequence


def _segment(db, archive, sequence, debut, texte, langue="fr", incertains=None):
    g = Segment(
        archive_id=archive.id,
        sequence_id=sequence.id,
        debut_s=debut,
        fin_s=debut + 4,
        texte=texte,
        langue=langue,
        mots_incertains=incertains or [],
    )
    db.add(g)
    db.flush()
    return g


def _lignes(db, sequence, langue):
    return list(
        db.scalars(
            select(SousTitre)
            .where(SousTitre.sequence_id == sequence.id, SousTitre.langue == langue)
            .order_by(SousTitre.debut_s)
        )
    )


def test_rien_si_l_option_n_est_pas_cochee(db):
    archive, sequence = _archive(
        db, options={"sous_titres": False, "langues_sous_titres": ["en"]}
    )
    _segment(db, archive, sequence, 100, "Bonjour")
    traducteur = TraducteurSimule()
    assert generer_sous_titres(db, archive.id, traducteur) == 0
    assert traducteur.appels == []
    assert _lignes(db, sequence, "en") == []


def test_traduction_et_meme_langue_sans_traduction(db):
    archive, sequence = _archive(
        db, options={"sous_titres": True, "langues_sous_titres": ["fr", "en"]}
    )
    _segment(db, archive, sequence, 100, "Il neigeait depuis trois jours.")
    _segment(
        db,
        archive,
        sequence,
        105,
        "On ne pouvait pas sortir.",
        incertains=[{"mot": "sortir", "debut": 19, "fin": 25, "probabilite": 0.3}],
    )
    traducteur = TraducteurSimule()

    generer_sous_titres(db, archive.id, traducteur)

    # Français → français : la transcription, sans appel au modèle.
    francais = _lignes(db, sequence, "fr")
    assert [st.texte for st in francais] == [
        "Il neigeait depuis trois jours.",
        "On ne pouvait pas sortir.",
    ]
    assert traducteur.appels == [
        (["Il neigeait depuis trois jours.", "On ne pouvait pas sortir."], "fr", "en")
    ]
    anglais = _lignes(db, sequence, "en")
    assert anglais[0].texte == "[en] Il neigeait depuis trois jours."
    # Règle 6 : rien n'est relu ; les mots incertains rendent la ligne « à vérifier ».
    assert all(st.relu is False for st in francais + anglais)
    assert [st.a_verifier for st in anglais] == [False, True]
    assert [st.a_verifier for st in francais] == [False, True]

    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "sous_titres"
        )
    ).one()
    assert ligne.acteur == "ia"
    assert ligne.details["relus"] is False


def test_derja_traduite_comme_de_l_arabe(db):
    archive, sequence = _archive(
        db,
        options={"sous_titres": True, "langues_sous_titres": ["fr", "ar"]},
        langues=("derja",),
    )
    _segment(db, archive, sequence, 100, "الثلج طاح ثلاث أيام", langue="derja")
    traducteur = TraducteurSimule()

    generer_sous_titres(db, archive.id, traducteur)

    assert traducteur.appels == [(["الثلج طاح ثلاث أيام"], "ar", "fr")]
    # derja → arabe : même écriture, on garde la transcription telle quelle.
    assert [st.texte for st in _lignes(db, sequence, "ar")] == ["الثلج طاح ثلاث أيام"]


def test_derja_passe_par_le_francais_pour_les_autres_langues(db):
    archive, sequence = _archive(
        db,
        options={"sous_titres": True, "langues_sous_titres": ["en", "fr"]},
        langues=("derja",),
    )
    _segment(db, archive, sequence, 100, "الثلج طاح ثلاث أيام", langue="derja")
    traducteur = TraducteurSimule()

    generer_sous_titres(db, archive.id, traducteur)

    # Une seule traduction depuis la derja, réutilisée : derja → fr, puis fr → en.
    assert traducteur.appels == [
        (["الثلج طاح ثلاث أيام"], "ar", "fr"),
        (["[fr] الثلج طاح ثلاث أيام"], "fr", "en"),
    ]
    assert [st.texte for st in _lignes(db, sequence, "en")] == [
        "[en] [fr] الثلج طاح ثلاث أيام"
    ]
    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "sous_titres"
        )
    ).one()
    assert ligne.details["par_le_francais"] is True


def test_mots_latins_gardes_tels_quels():
    traducteur = TraducteurSimule()
    traduits = sous_titres.traduire_en_gardant_le_latin(
        traducteur,
        ["يعطيك الصحة c'est pas grave خويا", "c'est la vie", "قال METI اليوم"],
        "ar",
    )
    # Une phrase française (3 mots ou plus) est gardée ; un sigle isolé reste dans la phrase.
    assert traducteur.appels == [
        (["يعطيك الصحة", "خويا", "قال METI اليوم"], "ar", "fr")
    ]
    assert traduits == [
        "[fr] يعطيك الصحة c'est pas grave [fr] خويا",
        "c'est la vie",
        "[fr] قال METI اليوم",
    ]


def test_passages_sans_ponctuation_traduits_ensemble(db):
    archive, sequence = _archive(
        db,
        options={"sous_titres": True, "langues_sous_titres": ["fr"]},
        langues=("derja",),
    )
    _segment(db, archive, sequence, 100, "كنت صغير", langue="derja")
    _segment(db, archive, sequence, 104.5, "نمشي للمدرسة", langue="derja")
    _segment(db, archive, sequence, 112, "بعيد برشا", langue="derja")  # 3,5 s plus tard
    traducteur = TraducteurSimule()

    generer_sous_titres(db, archive.id, traducteur)

    assert traducteur.appels == [(["كنت صغير نمشي للمدرسة", "بعيد برشا"], "ar", "fr")]
    lignes = _lignes(db, sequence, "fr")
    assert lignes[0].debut_s == 100 and lignes[-1].fin_s == 116


def test_phrase_ponctuee_non_reunie():
    g = [
        Segment(
            sequence_id=uuid.uuid4(), debut_s=0, fin_s=2, texte="Bonjour.", langue="fr"
        ),
    ]
    g.append(
        Segment(
            sequence_id=g[0].sequence_id,
            debut_s=2.2,
            fin_s=4,
            texte="Ça va",
            langue="fr",
        )
    )
    assert len(sous_titres.grouper_en_phrases(g, "fr")) == 2


def test_langue_absente_du_modele_ignoree_sans_rien_inventer(db):
    archive, sequence = _archive(
        db, options={"sous_titres": True, "langues_sous_titres": ["ber", "en"]}
    )
    _segment(db, archive, sequence, 100, "Bonjour")
    generer_sous_titres(db, archive.id, TraducteurSimule())

    assert _lignes(db, sequence, "ber") == []
    assert len(_lignes(db, sequence, "en")) == 1
    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "sous_titres"
        )
    ).one()
    assert ligne.details["langues_ignorees"] == ["ber"]


def test_les_lignes_relues_ne_sont_jamais_remplacees(db):
    archive, sequence = _archive(
        db, options={"sous_titres": True, "langues_sous_titres": ["en"]}
    )
    _segment(db, archive, sequence, 100, "Bonjour")
    db.add(
        SousTitre(
            sequence_id=sequence.id,
            langue="en",
            debut_s=100,
            fin_s=104,
            texte="Hello (corrigé par l'archiveur)",
            a_verifier=False,
            relu=True,
        )
    )
    db.flush()

    generer_sous_titres(db, archive.id, TraducteurSimule())

    assert [st.texte for st in _lignes(db, sequence, "en")] == [
        "Hello (corrigé par l'archiveur)"
    ]


def test_relance_remplace_les_lignes_non_relues(db):
    archive, sequence = _archive(
        db, options={"sous_titres": True, "langues_sous_titres": ["en"]}
    )
    _segment(db, archive, sequence, 100, "Bonjour")
    generer_sous_titres(db, archive.id, TraducteurSimule())
    generer_sous_titres(db, archive.id, TraducteurSimule())
    assert len(_lignes(db, sequence, "en")) == 1


# --- Exports -----------------------------------------------------------------------------


def test_srt_valide_et_vtt_relatifs_a_la_sequence(db):
    archive, sequence = _archive(
        db, options={"sous_titres": True, "langues_sous_titres": ["en"]}
    )
    _segment(db, archive, sequence, 101.0, "Bonjour")  # 1 s après le début (100 s)
    generer_sous_titres(db, archive.id, TraducteurSimule())

    srt = exporter_srt(db, sequence.id, "en")
    assert srt.splitlines()[:3] == [
        "1",
        "00:00:01,000 --> 00:00:05,000",
        "[en] Bonjour",
    ]
    assert re.fullmatch(
        r"(\d+\n\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}\n.+\n\n?)+",
        srt + "\n",
        flags=re.S,
    )
    vtt = exporter_vtt(db, sequence.id, "en")
    assert vtt.startswith("WEBVTT\n")
    assert "00:00:01.000 --> 00:00:05.000\n[en] Bonjour" in vtt


# --- Vrai modèle (optionnel) -----------------------------------------------------------


@pytest.mark.lent
def test_vrai_modele_m2m100():
    """Avec le modèle déjà téléchargé (`python -m pipelines.sous_titres --telecharger`)."""
    try:
        traducteur = sous_titres.charger_traducteur()
    except Exception as erreur:  # noqa: BLE001
        pytest.skip(f"Modèle M2M-100 absent : {erreur}")
    [traduction] = traducteur.traduire(["Il neigeait depuis trois jours."], "fr", "en")
    assert "snow" in traduction.lower()
