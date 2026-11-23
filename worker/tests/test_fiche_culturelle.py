"""Fiche culturelle (P-15) : repères recopiés d'un glossaire, sans modèle ni réseau."""

import uuid

import pytest
from app.models import (
    Archive,
    FicheCulturelle,
    Journal,
    Segment,
    Sequence,
    Utilisateur,
)
from sqlalchemy import select

import fiche_culturelle as tache
from pipelines import fiche_culturelle as fc

GLOSSAIRE = {
    "licence": "CC BY-SA 4.0",
    "releve_le": "2026-11-22",
    "sujets": [
        {
            "titre": "Chéchia",
            "phrase": "La chéchia est un couvre-chef porté par les deux sexes.",
            "url": "https://fr.wikipedia.org/w/index.php?oldid=1",
            "formes": ["chechia", "chechias"],
        },
        {
            "titre": "Bab Souika",
            "phrase": "Bab Souika est l'une des portes de la médina de Tunis.",
            "url": "https://fr.wikipedia.org/w/index.php?oldid=2",
            "formes": ["bab souika", "bap swicka"],
        },
    ],
}


def _passages(*textes):
    return [fc.Passage(10.0 * i, t) for i, t in enumerate(textes)]


def _titres(*textes):
    return [s["titre"] for s in fc.reperer(_passages(*textes), GLOSSAIRE)[1]]


def _fiche(db, parole, *, statut="en_cours"):
    archiveur, createur = (
        Utilisateur(
            email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
            nom=role,
            role=role,
            mot_de_passe_hash="x",
        )
        for role in ("archiveur", "createur")
    )
    db.add_all([archiveur, createur])
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Souvenirs de la médina",
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="publiee",
    )
    db.add(archive)
    db.flush()
    sequence = Sequence(
        archive_id=archive.id, numero=1, debut_s=30.0, fin_s=60.0, titre="Le souk"
    )
    db.add(sequence)
    db.flush()
    db.add(
        Segment(
            archive_id=archive.id,
            sequence_id=sequence.id,
            debut_s=42.0,
            fin_s=48.0,
            texte=parole,
            langue="fr",
        )
    )
    fiche = FicheCulturelle(
        sequence_id=sequence.id, demandeur_id=createur.id, statut=statut
    )
    if statut == "retiree":
        fiche.retiree_par, fiche.retiree_le = archiveur.id, fc.maintenant_utc()
    db.add(fiche)
    db.flush()
    return fiche, sequence


# --- Repérage -----------------------------------------------------------------------


def test_phrase_recopiee_avec_le_passage_et_son_minutage():
    passages = _passages("On partait tôt.", "Les enfants en chéchia couraient.")
    [repere], [source] = fc.reperer(passages, GLOSSAIRE)
    # Règle 7 : la phrase du glossaire, au caractère près.
    assert repere["texte"] == GLOSSAIRE["sujets"][0]["phrase"]
    assert repere["citation"] == "Les enfants en chéchia couraient."
    assert repere["debut_s"] == 10.0 and repere["source"] == source["id"] == "W1"
    assert source["url"].endswith("oldid=1") and source["licence"] == "CC BY-SA 4.0"


def test_mots_entiers_seulement():
    assert _titres("Un marchand de chéchiasserie à Bab Souikaville.") == []


def test_accents_tirets_et_fautes_de_transcription():
    assert _titres("De retour à Bap-Swicka.") == ["Bab Souika"]


def test_sujet_a_cheval_sur_deux_passages():
    [repere], _ = fc.reperer(_passages("on allait à Bab", "Souika le soir"), GLOSSAIRE)
    assert repere["citation"] == "on allait à Bab Souika le soir"
    assert repere["debut_s"] == 0.0


def test_ordre_de_citation_sans_doublon():
    assert _titres("À Bab Souika, des chéchias.", "Encore une chéchia.") == [
        "Bab Souika",
        "Chéchia",
    ]


def test_quatre_reperes_au_plus():
    sujets = [
        {"titre": str(i), "phrase": "p", "url": "u", "formes": [f"mot{i}"]}
        for i in range(6)
    ]
    passages = _passages(" ".join(f"mot{i}" for i in range(6)))
    reperes, _ = fc.reperer(passages, GLOSSAIRE | {"sujets": sujets})
    assert len(reperes) == fc.REPERES_MAX


# --- Le vrai glossaire ---------------------------------------------------------------


def test_glossaire_du_depot_bien_forme():
    sujets = fc.charger_glossaire()["sujets"]
    assert len({s["titre"] for s in sujets}) == len(sujets) >= 40
    formes = [" ".join(fc.mots(f)) for s in sujets for f in s["formes"]]
    assert len(set(formes)) == len(formes)  # une forme, un seul sujet
    for s in sujets:
        assert s["url"].startswith("https://fr.wikipedia.org/w/index.php?oldid=")
        assert s["phrase"].endswith(".") and len(s["phrase"]) >= 40


@pytest.mark.parametrize(
    "parole",
    [
        "On revient de Marseille.",  # pas La Marsa
        "Une histoire de voyage et de tendresse.",
        "Je suis tunisienne, artiste à la radio.",
    ],
)
def test_pas_de_repere_general_ou_hors_sujet(parole):
    assert fc.reperer(_passages(parole), fc.charger_glossaire()) == ([], [])


# --- Préparation --------------------------------------------------------------------


def test_fiche_prete_au_journal_sans_toucher_la_sequence(db):
    fiche, sequence = _fiche(db, "Des chéchias rouges.")
    assert fc.preparer(db, fiche.id, GLOSSAIRE) == "prete"
    assert fiche.affirmations[0]["debut_s"] == 12.0  # relatif à la séquence
    assert sequence.titre == "Le souk" and sequence.description is None
    lignes = db.scalars(
        select(Journal).where(Journal.action == "fiche_culturelle.preparee")
    )
    [ligne] = [x for x in lignes if x.details.get("fiche_id") == str(fiche.id)]
    assert ligne.acteur == "systeme" and ligne.details["relue"] is False
    assert ligne.details["reperes"] == ["Chéchia"]


def test_aucun_sujet_fiche_vide(db):
    fiche, _ = _fiche(db, "On parlait de choses et d'autres.")
    assert fc.preparer(db, fiche.id, GLOSSAIRE) == "vide"
    assert fiche.affirmations == [] and fiche.remarque.startswith(
        "Pas assez de sources"
    )


def test_fiche_retiree_jamais_touchee(db):
    fiche, _ = _fiche(db, "Des chéchias.", statut="retiree")
    assert fc.preparer(db, fiche.id, GLOSSAIRE) is None
    assert fiche.statut == "retiree"


@pytest.mark.parametrize(
    "parole",
    ["سخون لبلابي", "توكلنا في اللبلابي الني", "واللبلابي", "بالّلبلابي", "لبلابى"],
)
def test_ecriture_arabe_et_particules_collees(parole):
    _, sources = fc.reperer([fc.Passage(0, parole)], fc.charger_glossaire())
    assert [s["titre"] for s in sources] == ["Lablabi"]


@pytest.mark.parametrize(
    "parole",
    [
        "يا زيت زيتونة",  # une olive, pas la mosquée
        "تعبر الافريقي",  # pas le Club africain
        "المولد الكهربائي",  # un groupe électrogène, pas le Mouled
        "عطيني بريكة",  # un briquet, pas un brik
        "كيف جربه",  # « il l'a essayé », pas Djerba
        "شيء مألوف",  # « familier », pas le malouf
        "المزود بالماء",  # le fournisseur, pas le mezoued
    ],
)
def test_mots_arabes_ambigus_ignores(parole):
    assert fc.reperer([fc.Passage(0, parole)], fc.charger_glossaire()) == ([], [])


def test_formes_collees_sans_collision():
    vues: dict[str, str] = {}
    for sujet in fc.charger_glossaire()["sujets"]:
        for forme in map(fc.mots, sujet["formes"]):
            for variante in map(" ".join, fc.variantes(forme)):
                assert vues.setdefault(variante, sujet["titre"]) == sujet["titre"]


def test_sans_reseau(db, monkeypatch):
    import urllib.request

    def interdit(*_args, **_kwargs):
        raise AssertionError("règle 5 : rien ne doit sortir")

    monkeypatch.setattr(urllib.request, "urlopen", interdit)
    fiche, _ = _fiche(db, "Des chéchias rouges.")
    assert fc.preparer(db, fiche.id) == "prete"


def test_tache_rq(monkeypatch):
    vus = []

    class Session:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def commit(self):
            vus.append("commit")

    monkeypatch.setattr(tache, "SessionLocal", Session)
    monkeypatch.setattr(tache, "preparer", lambda _db, fid: vus.append(fid) or "prete")
    identifiant = uuid.uuid4()
    assert tache.preparer_fiche_culturelle(str(identifiant)) == "prete"
    assert vus == [identifiant, "commit"]
