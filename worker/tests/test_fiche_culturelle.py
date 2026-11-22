"""Fiche culturelle sourcée (P-15), avec un modèle et un Wikipédia simulés."""

import io
import json
import urllib.error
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
from pipelines.fiches import ModeleInjoignable

PAROLE = "Le samedi, on allait au souk de la médina acheter des chéchias rouges."
ARTICLE = fc.Source(
    "W1",
    "wikipedia",
    "Chéchia",
    "La chéchia est un couvre-chef traditionnel en laine feutrée, de couleur rouge. "
    "Sa fabrication à Tunis remonte au XVIIe siècle, dans le souk El Chaouachia.",
    url="https://fr.wikipedia.org/wiki/Ch%C3%A9chia",
    licence="CC BY-SA 4.0",
)


def _affirmation(**champs):
    return {
        "texte": "La chéchia est un couvre-chef traditionnel en laine feutrée rouge.",
        "source": "W1",
        "citation": "un couvre-chef traditionnel en laine feutrée",
        **champs,
    }


def _reponse(*affirmations):
    return json.dumps({"affirmations": list(affirmations)}, ensure_ascii=False)


class Generateur:
    def __init__(self, reponse=None, erreur=None):
        self.reponse, self.erreur, self.messages = reponse, erreur, []

    def __call__(self, consigne, message):
        self.messages.append(message)
        if self.erreur:
            raise self.erreur
        return self.reponse


class Chercheur:
    def __init__(self, articles=(ARTICLE,), erreur=None):
        self.articles, self.erreur, self.requetes = list(articles), erreur, []

    def __call__(self, requetes, pertinent):
        self.requetes.append(requetes)
        self.pertinent = pertinent
        if self.erreur:
            raise self.erreur
        return [a for a in self.articles if pertinent(a.titre)]


def _fiche(db, *, statut="en_cours"):
    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Fonds de la médina",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    createur = Utilisateur(
        email=f"createur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Nadia",
        role="createur",
        mot_de_passe_hash="x",
    )
    db.add_all([archiveur, createur])
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Souvenirs de la médina",
        lieu="Tunis",
        annee=1975,
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="publiee",
    )
    db.add(archive)
    db.flush()
    sequence = Sequence(
        archive_id=archive.id,
        numero=1,
        debut_s=30.0,
        fin_s=60.0,
        lieu="Tunis",
        annee=1975,
        mots_cles=["chéchia", "souk"],
    )
    db.add(sequence)
    db.flush()
    db.add(
        Segment(
            archive_id=archive.id,
            sequence_id=sequence.id,
            debut_s=42.0,
            fin_s=48.0,
            texte=PAROLE,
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


def _journal(db, action, fiche):
    # Seulement les lignes de cette fiche : la base locale peut en contenir d'autres.
    lignes = db.scalars(select(Journal).where(Journal.action == action))
    return [ligne for ligne in lignes if ligne.details.get("fiche_id") == str(fiche.id)]


# --- Vérification des phrases (règle 7) ---------------------------------------------


SOURCES = {
    "W1": ARTICLE,
    "T1": fc.Source("T1", "transcription", "Transcription, 0:12", PAROLE, debut_s=12),
    "D": fc.Source(
        "D", "depot", "Informations du dépôt", "archive « X », lieu : Tunis."
    ),
}


def test_phrase_prouvee_par_sa_source():
    assert fc.verifier(_affirmation(), SOURCES) == {
        "texte": _affirmation()["texte"],
        "source": "W1",
        "citation": "un couvre-chef traditionnel en laine feutrée",
    }


def test_citation_a_la_ponctuation_et_aux_accents_pres():
    a = _affirmation(citation="« Un couvre-chef traditionnel, en laine feutree »")
    assert fc.verifier(a, SOURCES) is not None


def test_phrase_tiree_de_la_transcription():
    a = {
        "texte": "Dans l'extrait, un témoin raconte qu'on allait au souk de la médina.",
        "source": "T1",
        "citation": "on allait au souk de la médina",
    }
    assert fc.verifier(a, SOURCES) is not None


@pytest.mark.parametrize(
    "champs",
    [
        {"citation": "un bonnet porté par les pêcheurs du port"},  # pas dans la source
        {"citation": "laine"},  # trop courte pour prouver quoi que ce soit
        {"source": "D", "citation": "un bonnet rouge"},  # nulle part
        {"texte": "Depuis 1850, la chéchia est un couvre-chef traditionnel en laine."},
        {
            "texte": "La chéchia est un couvre-chef traditionnel en laine, venu d'Andalousie."
        },
        {
            "texte": "Ce bonnet symbolise la résistance nationale contre la colonisation."
        },
        {"texte": "Chéchia."},
        # « mère » et « offerte » ne sont pas dans la source (mots de 4 lettres compris).
        {"texte": "La chéchia, couvre-chef en laine feutrée, était offerte à la mère."},
    ],
)
def test_phrase_rejetee(champs):
    assert fc.verifier(_affirmation(**champs), SOURCES) is None


@pytest.mark.parametrize("annoncee", ["T1", "W9", ""])
def test_mauvais_numero_de_source_corrige(annoncee):
    # Le petit modèle se trompe de numéro : la phrase va à la source qui contient le
    # passage cité.
    assert fc.verifier(_affirmation(source=annoncee), SOURCES)["source"] == "W1"


def test_titre_pertinent_seulement_s_il_est_dans_la_sequence():
    pertinent = fc.titre_pertinent(
        "Pendant le ramadan, on dansait après l'iftar. Tunis"
    )
    assert pertinent("Ramadan")
    assert pertinent("Iftar")
    assert pertinent("Tunis (ville)")  # la précision entre parenthèses ne compte pas
    assert not pertinent("Les Quatre Filles du docteur March")
    assert not pertinent("Steevy Gustave")
    assert not pertinent("(homonymie)")


def test_reponse_illisible_ou_doublons():
    sources = list(SOURCES.values())
    assert fc.lire_affirmations("pas du json", sources) == ([], 0)
    assert fc.lire_affirmations('{"autre": 1}', sources) == ([], 0)
    retenues, rejetees = fc.lire_affirmations(
        _reponse(_affirmation(), _affirmation(), _affirmation(citation="rien de tel")),
        sources,
    )
    assert len(retenues) == 1 and rejetees == 2
    # Même passage cité, phrase à peine reformulée : une seule est gardée.
    autre = _affirmation(
        texte="La chéchia est un couvre-chef traditionnel, en laine feutrée."
    )
    retenues, _ = fc.lire_affirmations(_reponse(_affirmation(), autre), sources)
    assert len(retenues) == 1


# --- Préparation --------------------------------------------------------------------


def test_fiche_prete_avec_ses_sources(db):
    fiche, sequence = _fiche(db)
    a_transcription = {
        "texte": "Un témoin raconte qu'on allait au souk de la médina le samedi.",
        "source": "T1",
        "citation": "on allait au souk de la médina",
    }
    generer = Generateur(_reponse(_affirmation(), a_transcription))
    chercher = Chercheur()

    assert fc.preparer(db, fiche.id, generer, chercher) == "prete"

    assert [a["source"] for a in fiche.affirmations] == ["W1", "T1"]
    sources = {s["id"]: s for s in fiche.sources}
    assert set(sources) == {"W1", "T1"}  # seulement les sources citées
    assert sources["W1"]["url"].startswith("https://fr.wikipedia.org/")
    assert sources["W1"]["licence"] == "CC BY-SA 4.0"
    assert sources["T1"]["debut_s"] == 12.0  # minutage relatif à la séquence
    assert fiche.prete_le is not None and fiche.remarque is None
    # Règle 5 : la requête Wikipédia ne contient que des données publiées.
    assert chercher.requetes == [
        ["Tunis", "chéchia", "souk", "Tunis chéchia", "Tunis souk"]
    ]
    assert "médina acheter" not in " ".join(chercher.requetes[0])
    # Le modèle a reçu les trois sortes de sources, numérotées.
    message = generer.messages[0]
    assert "[D] Informations du dépôt" in message
    assert "[T1 0:12]" in message and "[W1] Wikipédia, « Chéchia »" in message
    (ligne,) = _journal(db, "fiche_culturelle.preparee", fiche)
    assert ligne.details["statut"] == "prete" and ligne.details["relue"] is False
    assert ligne.details["retenues"] == 2


def test_wikipedia_injoignable_sources_de_l_archive(db):
    fiche, _ = _fiche(db)
    a = {
        "texte": "Un témoin raconte qu'on allait au souk de la médina le samedi.",
        "source": "T1",
        "citation": "on allait au souk de la médina",
    }
    chercher = Chercheur(erreur=fc.WikipediaInjoignable("pas de réseau"))
    assert fc.preparer(db, fiche.id, Generateur(_reponse(a)), chercher) == "prete"
    assert "Wikipédia n'a pas répondu" in fiche.remarque
    assert (
        _journal(db, "fiche_culturelle.preparee", fiche)[0].details["wikipedia"]
        is False
    )


def test_aucune_phrase_valable_fiche_vide(db):
    fiche, _ = _fiche(db)
    inventee = _affirmation(citation="une phrase qui n'existe nulle part ici")
    assert (
        fc.preparer(db, fiche.id, Generateur(_reponse(inventee)), Chercheur()) == "vide"
    )
    assert fiche.affirmations == [] and fiche.sources == []
    assert fiche.remarque.startswith("Pas assez de sources")


def test_wikipedia_injoignable_sans_phrase_echec_relancable(db):
    fiche, _ = _fiche(db)
    inventee = _affirmation(citation="une phrase qui n'existe nulle part ici")
    chercher = Chercheur(erreur=fc.WikipediaInjoignable("DNS"))
    assert (
        fc.preparer(db, fiche.id, Generateur(_reponse(inventee)), chercher) == "echec"
    )
    assert "réessayez" in fiche.remarque


def test_modele_injoignable_echec(db):
    fiche, _ = _fiche(db)
    generer = Generateur(erreur=ModeleInjoignable("llm arrêté"))
    assert fc.preparer(db, fiche.id, generer, Chercheur()) == "echec"
    assert "ne répond pas" in fiche.remarque


def test_fiche_retiree_jamais_touchee(db):
    fiche, _ = _fiche(db, statut="retiree")
    generer = Generateur(_reponse(_affirmation()))
    assert fc.preparer(db, fiche.id, generer, Chercheur()) is None
    assert generer.messages == [] and fiche.statut == "retiree"


def test_la_sequence_n_est_jamais_modifiee(db):
    fiche, sequence = _fiche(db)
    avant = (sequence.titre, sequence.description, sequence.lieu, sequence.annee)
    fc.preparer(db, fiche.id, Generateur(_reponse(_affirmation())), Chercheur())
    assert (
        sequence.titre,
        sequence.description,
        sequence.lieu,
        sequence.annee,
    ) == avant


def test_tache_rq(db, monkeypatch):
    fiche, _ = _fiche(db)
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
    assert tache.preparer_fiche_culturelle(str(fiche.id)) == "prete"
    assert vus == [fiche.id, "commit"]


# --- Wikipédia ----------------------------------------------------------------------


def _wikipedia(pages):
    return io.BytesIO(json.dumps({"query": {"pages": pages}}).encode())


def test_wikipedia_lit_les_intros_et_saute_les_homonymies(monkeypatch):
    demandes = []

    def ouvrir(demande, timeout):
        demandes.append(demande)
        return _wikipedia(
            [
                {
                    "index": 2,
                    "title": "Souk",
                    "extract": "Un souk est un marché.",
                    "fullurl": "https://fr.wikipedia.org/wiki/Souk",
                },
                {
                    "index": 1,
                    "title": "Tunis (homonymie)",
                    "extract": "Tunis peut désigner plusieurs lieux.",
                },
            ]
        )

    monkeypatch.setattr(fc.urllib.request, "urlopen", ouvrir)
    articles = fc.chercher_wikipedia(["Tunis souk", "Tunis"])
    assert [a.titre for a in articles] == ["Souk"]
    # Un article hors sujet n'est pas gardé.
    assert fc.chercher_wikipedia(["Tunis"], lambda titre: titre != "Souk") == []
    assert articles[0].id == "W1" and articles[0].licence == "CC BY-SA 4.0"
    assert demandes[0].full_url.startswith("https://fr.wikipedia.org/w/api.php?")
    # Identifiant générique : ni nom ni adresse de l'équipe.
    assert demandes[0].get_header("User-agent") == fc.AGENT
    assert "@" not in fc.AGENT


def test_wikipedia_injoignable(monkeypatch):
    def ouvrir(demande, timeout):
        raise urllib.error.URLError("pas de réseau")

    monkeypatch.setattr(fc.urllib.request, "urlopen", ouvrir)
    with pytest.raises(fc.WikipediaInjoignable):
        fc.chercher_wikipedia(["Tunis"])


def test_termes_sans_lieu():
    sequence = Sequence(mots_cles=["mariage", "musique", "danse"])
    archive = Archive(titre="Fête")
    assert fc.termes_recherche(sequence, archive) == ["mariage", "musique", "danse"]
