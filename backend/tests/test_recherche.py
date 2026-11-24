"""Recherche par le sens et fiche publique (P-08), avec des vecteurs simulés.

Le vrai modèle E5 n'est jamais chargé : chaque thème occupe un axe du vecteur.
"""

import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.limiter import limiter
from app.main import app
from app.models import (
    AccordPersonne,
    Archive,
    DemandeRetrait,
    Segment,
    Sequence,
    SousTitre,
    Utilisateur,
)
from app.services import recherche as service
from app.services.recherche import mots_communs

DIM = 768
THEMES = ["neige", "marche", "mariage", "musique"]


def vecteur_simule(texte: str) -> list[float]:
    v = [0.0] * DIM
    for i, theme in enumerate(THEMES):
        if theme in service.normaliser(texte):
            v[i] = 1.0
    v[-1] = 0.1  # jamais nul
    return v


@pytest.fixture
def client(db: Session, monkeypatch) -> Iterator[TestClient]:
    monkeypatch.setattr(service, "vecteur_requete", vecteur_simule)
    app.dependency_overrides[get_db] = lambda: db
    limiter.reset()
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


def _archiveur(db: Session) -> Utilisateur:
    u = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.tn",
        nom="Hela Ben Salah",
        organisation="Fonds Mémoire du Sud",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


def publier(
    db: Session,
    phrases: list[str],
    *,
    titre: str = "Séquence",
    lieu: str = "Tunis, Tunisie",
    annee: int = 1990,
    langue: str = "fr",
    prix: int | None = 40000,
    archive: Archive | None = None,
    numero: int = 1,
) -> Sequence:
    """Séquence publiée, visible, avec ses segments déjà indexés."""
    if archive is None:
        archive = Archive(
            proprietaire_id=_archiveur(db).id,
            titre=f"Archive {titre}",
            lieu=lieu,
            annee=annee,
            langues=[langue],
            cle_original="originaux/x.mp4",
            empreinte_sha256="0" * 64,
            statut="publiee",
            droits_detenus=True,
            accord_personnes=True,
        )
        db.add(archive)
        db.flush()
    sequence = Sequence(
        archive_id=archive.id,
        numero=numero,
        debut_s=100.0,
        fin_s=100.0 + 5 * len(phrases),
        titre=titre,
        lieu=lieu,
        annee=annee,
        statut="publiee",
        prix_documentaire_millimes=prix,
    )
    db.add(sequence)
    db.flush()
    for i, phrase in enumerate(phrases):
        db.add(
            Segment(
                archive_id=archive.id,
                sequence_id=sequence.id,
                debut_s=100.0 + 5 * i,
                fin_s=104.0 + 5 * i,
                texte=phrase,
                langue=langue,
                vecteur=vecteur_simule(phrase),
            )
        )
    db.flush()
    return sequence


def _ids(reponse) -> list[str]:
    return [r["id"] for r in reponse.json()["resultats"]]


# --- « Pourquoi ce résultat » -----------------------------------------------------


def test_mots_communs_sans_accents_ni_majuscules():
    assert mots_communs("Marché à DAKAR", "Le marche de Dakar, le samedi") == [
        "marche",
        "Dakar",
    ]


def test_mots_communs_meme_racine_et_mots_vides_ignores():
    phrase = "Ça faisait trois jours qu'il neigeait"
    assert mots_communs("la neige dans la rue", phrase) == ["neigeait"]
    assert mots_communs("il y a des jours", phrase) == ["jours"]


def test_mots_communs_sans_doublon():
    assert mots_communs("musique", "Musique, musique partout") == ["Musique"]


# --- Recherche ------------------------------------------------------------------------


def test_la_bonne_sequence_en_premier_avec_sa_phrase(client, db):
    marche = publier(db, ["Le marché Sandaga le samedi"], titre="Marché")
    neige = publier(
        db,
        ["On ne pouvait pas sortir", "Ça faisait trois jours qu'il neigeait"],
        titre="Premier hiver",
        lieu="Montréal, Québec",
    )

    reponse = client.get("/recherche", params={"q": "la neige à Montréal"})

    assert reponse.status_code == 200
    corps = reponse.json()
    assert _ids(reponse)[0] == str(neige.id)
    assert str(marche.id) in _ids(reponse)
    premier = corps["resultats"][0]
    assert premier["phrase"] == "Ça faisait trois jours qu'il neigeait"
    assert premier["mots_communs"] == ["neigeait"]
    assert premier["titre"] == "Premier hiver"
    assert premier["prix_des"] == 40000
    assert premier["gratuit_education"] is True
    assert premier["accord_personnes"] is True
    assert premier["duree_s"] == 10.0


def _retrait(db, sequence, statut):
    db.add(
        DemandeRetrait(
            sequence_id=sequence.id,
            qui="personne",
            message="Je n'ai pas donné mon accord.",
            statut=statut,
        )
    )


CACHEES = {
    "non_publiee": lambda db, s: setattr(s, "statut", "brouillon"),
    "bloquee": lambda db, s: setattr(s, "statut", "bloquee"),
    "retrait_en_cours": lambda db, s: _retrait(db, s, "a_decider"),
    "personne_sans_accord": lambda db, s: db.add(
        AccordPersonne(
            sequence_id=s.id, description="Femme au foulard", statut="manquant"
        )
    ),
    "droits_non_confirmes": lambda db, s: setattr(
        db.get(Archive, s.archive_id), "droits_detenus", False
    ),
}


@pytest.mark.parametrize("cas", CACHEES)
def test_sequence_cachee_nulle_part(client, db, cas):
    visible = publier(db, ["La neige sur la ville"], titre="Visible")
    cachee = publier(db, ["La neige sur la médina"], titre="Cachée")
    CACHEES[cas](db, cachee)
    db.flush()

    recherche = client.get("/recherche", params={"q": "neige"})
    assert str(cachee.id) not in _ids(recherche)
    assert str(visible.id) in _ids(recherche)

    assert client.get(f"/sequences/{cachee.id}").status_code == 404
    similaires = client.get(f"/sequences/{visible.id}").json()["similaires"]
    assert str(cachee.id) not in [s["id"] for s in similaires]

    recentes = client.get("/recherche/recentes", params={"limite": 12}).json()
    assert str(cachee.id) not in [r["id"] for r in recentes]


@pytest.mark.parametrize("q", ["", "   "])
def test_requete_vide_refusee(client, q):
    assert client.get("/recherche", params={"q": q}).status_code == 422


def test_requete_absente_refusee(client):
    assert client.get("/recherche").status_code == 422


# --- Filtres ----------------------------------------------------------------------------


def test_filtre_region(client, db):
    tunis = publier(db, ["Le marché de Tunis"], lieu="Tunis, Tunisie")
    dakar = publier(db, ["Le marché Sandaga"], lieu="Dakar, Sénégal")

    ids = _ids(client.get("/recherche", params={"q": "marché", "region": "Maghreb"}))
    assert str(tunis.id) in ids
    assert str(dakar.id) not in ids


def test_region_inconnue_refusee(client):
    reponse = client.get("/recherche", params={"q": "marché", "region": "Atlantide"})
    assert reponse.status_code == 422


def test_filtre_langue(client, db):
    derja = publier(db, ["سوق الأحد marché"], langue="derja")
    francais = publier(db, ["Le marché du dimanche"], langue="fr")

    ids = _ids(client.get("/recherche", params={"q": "marché", "langue": "derja"}))
    assert ids == [str(derja.id)]
    assert str(francais.id) not in ids


def test_filtre_epoque(client, db):
    ancien = publier(db, ["Un mariage à Sfax"], annee=1962)
    recent = publier(db, ["Un mariage à Sousse"], annee=1995)

    ids = _ids(client.get("/recherche", params={"q": "mariage", "de": 1960, "a": 1970}))
    assert ids == [str(ancien.id)]
    assert str(recent.id) not in ids


def test_filtre_archive(client, db):
    ici = publier(db, ["Un mariage à Sfax"])
    ailleurs = publier(db, ["Un mariage à Sousse"])

    ids = _ids(
        client.get(
            "/recherche", params={"q": "mariage", "archive": str(ici.archive_id)}
        )
    )
    assert ids == [str(ici.id)]
    assert str(ailleurs.id) not in ids


def test_filtre_archive_ne_montre_pas_les_sequences_cachees(client, db):
    # Règle 1 : filtrer sur une archive ne contourne pas la visibilité.
    visible = publier(db, ["Un mariage à Sfax"])
    cachee = publier(
        db,
        ["Un mariage à Sousse"],
        archive=db.get(Archive, visible.archive_id),
        numero=2,
    )
    cachee.statut = "bloquee"
    db.flush()

    ids = _ids(
        client.get(
            "/recherche", params={"q": "mariage", "archive": str(visible.archive_id)}
        )
    )
    assert ids == [str(visible.id)]


def test_archive_invalide_refusee(client):
    assert (
        client.get(
            "/recherche", params={"q": "mariage", "archive": "pas-un-uuid"}
        ).status_code
        == 422
    )


def test_epoque_inversee_refusee(client):
    reponse = client.get("/recherche", params={"q": "mariage", "de": 1990, "a": 1960})
    assert reponse.status_code == 422


def test_filtre_usage_payant_exige_un_prix(client, db):
    avec_prix = publier(db, ["Musique au café"], prix=40000)
    sans_prix = publier(db, ["Musique dans la rue"], prix=None)

    payant = _ids(
        client.get("/recherche", params={"q": "musique", "usage": "documentaire"})
    )
    # La base peut contenir d'autres séquences publiées : on ne regarde que les nôtres.
    assert str(avec_prix.id) in payant
    assert str(sans_prix.id) not in payant
    education = _ids(
        client.get("/recherche", params={"q": "musique", "usage": "education"})
    )
    assert {str(avec_prix.id), str(sans_prix.id)} <= set(education)


# --- Pagination ---------------------------------------------------------------------


def test_pagination_par_vingt(client, db):
    # Toute séquence visible sort de la recherche : on part de ce qui existe déjà.
    deja = client.get("/recherche", params={"q": "musique"}).json()["total"]
    archive = publier(db, ["La musique du soir"], numero=1).archive_id
    archive = db.get(Archive, archive)
    for n in range(2, 26):
        publier(db, [f"La musique numéro {n}"], archive=archive, numero=n)

    page1 = client.get("/recherche", params={"q": "musique"}).json()
    page2 = client.get("/recherche", params={"q": "musique", "page": 2}).json()

    total = deja + 25
    assert (page1["total"], len(page1["resultats"])) == (total, 20)
    assert (page2["page"], len(page2["resultats"])) == (2, min(20, total - 20))
    assert not {r["id"] for r in page1["resultats"]} & {
        r["id"] for r in page2["resultats"]
    }


# --- Récentes et fiche --------------------------------------------------------------


def test_recentes(client, db):
    publier(db, ["Première"], titre="Une")
    derniere = publier(db, ["Seconde"], titre="Deux")
    recentes = client.get("/recherche/recentes", params={"limite": 1}).json()
    assert [r["id"] for r in recentes] == [str(derniere.id)]
    assert recentes[0]["phrase"] == "Seconde"


def test_fiche_transcription_non_relue_puis_verifiee(client, db):
    sequence = publier(
        db,
        [
            "Ça faisait trois jours qu'il neigeait",
            "Mon père disait qu'on n'avait jamais vu ça",
        ],
        titre="Premier hiver à Montréal",
    )
    db.add(
        SousTitre(
            sequence_id=sequence.id, langue="en", debut_s=0, fin_s=4, texte="Snow"
        )
    )
    db.add(
        AccordPersonne(sequence_id=sequence.id, description="Enfant", statut="accord")
    )
    db.flush()

    fiche = client.get(f"/sequences/{sequence.id}").json()
    assert fiche["titre"] == "Premier hiver à Montréal"
    assert fiche["archiveur"] == "Fonds Mémoire du Sud"
    assert fiche["personnes_filmees"] == 1
    assert fiche["part_archiveur_pourcent"] == 80
    assert fiche["langues_sous_titres"] == ["en"]
    assert fiche["droits"]["ne_peut_pas"]
    transcription = fiche["transcription"]
    assert transcription["relue"] is False
    assert transcription["verifiee_par"] is None
    # Timecodes relatifs au début de la séquence (le lecteur commence à 0).
    assert [
        (ligne["debut_s"], ligne["texte"][:8]) for ligne in transcription["lignes"]
    ] == [
        (0.0, "Ça faisa"),
        (5.0, "Mon père"),
    ]

    archive = db.get(Archive, sequence.archive_id)
    sequence.validations = {"transcription": {"par": str(archive.proprietaire_id)}}
    db.flush()
    transcription = client.get(f"/sequences/{sequence.id}").json()["transcription"]
    assert transcription["relue"] is True
    assert transcription["verifiee_par"] == "Fonds Mémoire du Sud"


def test_similaires_proches_et_sans_la_sequence_elle_meme(client, db):
    neige = publier(db, ["La neige à Montréal"], titre="Neige 1")
    autre_neige = publier(db, ["La neige à Québec"], titre="Neige 2")
    publier(db, ["Le marché Sandaga"], titre="Marché")

    similaires = client.get(f"/sequences/{neige.id}").json()["similaires"]
    ids = [s["id"] for s in similaires]
    assert str(neige.id) not in ids
    assert ids[0] == str(autre_neige.id)


def test_sequence_inconnue_404(client):
    reponse = client.get(f"/sequences/{uuid.uuid4()}")
    assert reponse.status_code == 404
    assert reponse.json()["detail"] == "Cette séquence n'est pas disponible."


# --- Débit ------------------------------------------------------------------------------


def test_trente_recherches_par_minute(client, db):
    publier(db, ["La neige"])
    for _ in range(30):
        assert client.get("/recherche", params={"q": "neige"}).status_code == 200
    assert client.get("/recherche", params={"q": "neige"}).status_code == 429


def test_sous_titres_vtt(client, db):
    sequence = publier(db, ["Ça faisait trois jours", "qu'il neigeait"])
    db.add(
        SousTitre(
            sequence_id=sequence.id,
            langue="en",
            debut_s=100.0,
            fin_s=104.5,
            texte="Snow",
        )
    )
    db.flush()

    vtt = client.get(
        f"/sequences/{sequence.id}/sous-titres.vtt", params={"langue": "en"}
    )
    assert vtt.status_code == 200
    assert vtt.headers["content-type"].startswith("text/vtt")
    assert vtt.text.splitlines()[:6] == [
        "WEBVTT",
        "",
        "NOTE Sous-titres générés par l'IA (Eterna) : elle peut se tromper.",
        "",
        "00:00:00.000 --> 00:00:04.500",
        "Snow",
    ]

    original = client.get(
        f"/sequences/{sequence.id}/sous-titres.vtt", params={"langue": "original"}
    )
    assert "00:00:05.000 --> 00:00:09.000\nqu'il neigeait" in original.text
    assert "NOTE Transcription faite par l'IA" in original.text

    sequence.statut = "brouillon"
    db.flush()
    assert client.get(f"/sequences/{sequence.id}/sous-titres.vtt").status_code == 404
