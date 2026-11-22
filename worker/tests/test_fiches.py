"""Titres, descriptions et mots-clés proposés (P-12), avec un modèle simulé."""

import json
import urllib.error
import uuid
from pathlib import Path

import pytest
from app.models import Archive, Journal, Segment, Sequence, Utilisateur
from sqlalchemy import select

import taches
from pipelines import fiches
from pipelines.fiches import lire_fiche, proposer_fiches

TRANSCRIPTION = (
    "Je dis donc que Tasso a été maire de Marseille en 1935, au Front populaire."
)


def _reponse(**champs) -> str:
    return json.dumps(
        {
            "titre": "Tasso, maire de Marseille",
            "description": "Un témoin évoque Henri Tasso, maire de Marseille.",
            "mots_cles": [
                "marseille",
                "maire",
                "tasso",
                "front populaire",
                "témoignage",
            ],
            **champs,
        },
        ensure_ascii=False,
    )


class Generateur:
    def __init__(self, reponses):
        self.reponses = list(reponses)
        self.messages = []

    def __call__(self, consigne, message):
        self.messages.append((consigne, message))
        return self.reponses.pop(0)


def _archive(db, *, titres=True, transcription=TRANSCRIPTION, sequences=1):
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
        lieu="Marseille, France",
        annee=1979,
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="en_preparation",
        options_ia={"titres": titres},
    )
    db.add(archive)
    db.flush()
    resultat = []
    for n in range(sequences):
        s = Sequence(
            archive_id=archive.id,
            numero=n + 1,
            debut_s=10.0 * n,
            fin_s=10.0 * n + 10,
            lieu="Marseille, France",
            annee=1979,
        )
        db.add(s)
        db.flush()
        if transcription:
            db.add(
                Segment(
                    archive_id=archive.id,
                    sequence_id=s.id,
                    debut_s=10.0 * n,
                    fin_s=10.0 * n + 5,
                    texte=transcription,
                    langue="fr",
                )
            )
        resultat.append(s)
    db.flush()
    return archive, resultat


# --- Lecture de la réponse ----------------------------------------------------------


def test_reponse_valide():
    fiche = lire_fiche(_reponse(), TRANSCRIPTION, 1979)
    assert fiche.titre == "Tasso, maire de Marseille"
    assert fiche.mots_cles[0] == "marseille"


@pytest.mark.parametrize(
    "reponse",
    [
        "pas du json",
        "[1, 2]",
        _reponse(titre=""),
        _reponse(titre="x" * 61),
        _reponse(description="y" * 401),
        _reponse(mots_cles="marseille"),
        _reponse(mots_cles=[]),
    ],
)
def test_reponse_invalide_rejetee(reponse):
    assert lire_fiche(reponse, TRANSCRIPTION, 1979) is None


@pytest.mark.parametrize(
    "champs",
    [
        # Coupures réelles relevées en base : la limite du schéma ferme la chaîne.
        {"titre": "Durant les années 20 à Tunis, le narrateur s'est livré à des"},
        {"titre": ("mot " * 15)},  # 60 avec l'espace de fin, 59 une fois nettoyé
        {"description": ("Il raconte la ville. " * 20)[:388] + " et il y avait"},
        {"description": "y" * 398},
    ],
)
def test_texte_coupe_a_la_limite_rejete(champs):
    assert lire_fiche(_reponse(**champs), TRANSCRIPTION, 1979) is None


@pytest.mark.parametrize(
    "champs",
    [
        {"titre": "Un poème sur la différence entre le fanatisme et la réalité"},  # 59
        {"description": "y" * 398 + "."},
        {"description": "y" * 397 + " !"},
        {"description": "Un témoin évoque la ville"},  # courte, sans point : gardée
    ],
)
def test_texte_long_mais_complet_garde(champs):
    assert lire_fiche(_reponse(**champs), TRANSCRIPTION, 1979) is not None


def test_annee_inventee_rejetee_regle_7():
    # 1962 n'est ni dite dans la transcription, ni donnée par l'archiviste.
    assert lire_fiche(_reponse(titre="Marseille en 1962"), TRANSCRIPTION, 1979) is None
    # 1935 est dite, 1979 vient du dépôt : acceptées.
    assert lire_fiche(_reponse(titre="Marseille en 1935"), TRANSCRIPTION, 1979)
    assert lire_fiche(_reponse(titre="Souvenirs de 1979"), TRANSCRIPTION, 1979)


def test_mots_cles_normalises():
    fiche = lire_fiche(
        _reponse(mots_cles=["Marseille", "marseille", " Maire ", "", "a", "b", "c"]),
        TRANSCRIPTION,
        None,
    )
    assert fiche.mots_cles == ["marseille", "maire", "a", "b", "c"]


# --- Base de données --------------------------------------------------------------------


def test_propositions_enregistrees_lieu_et_annee_intacts(db):
    archive, [sequence] = _archive(db)
    generateur = Generateur([_reponse(titre="Marseille en 1962")])  # année inventée
    generateur.reponses = [_reponse()]

    assert proposer_fiches(db, archive.id, generateur) == 1

    assert sequence.titre == "Tasso, maire de Marseille"
    assert "Henri Tasso" in sequence.description
    assert len(sequence.mots_cles) == 5
    # Règle 7 : le lieu et l'année du dépôt ne sont jamais modifiés.
    assert (sequence.lieu, sequence.annee) == ("Marseille, France", 1979)
    # Pas validé : C6 l'affiche « Proposé par l'IA ».
    assert "titres" not in (sequence.validations or {})
    # Seule la transcription, avec le lieu et l'année du dépôt, est envoyée.
    consigne, message = generateur.messages[0]
    assert "n'invente" in consigne
    assert TRANSCRIPTION in message and "1979" in message
    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "titres_proposes"
        )
    ).one()
    assert ligne.acteur == "ia"
    assert ligne.details["retenues"] == 1


def test_reponse_invalide_la_sequence_reste_a_ecrire(db):
    archive, [sequence] = _archive(db)
    assert proposer_fiches(db, archive.id, Generateur(["{cassé"])) == 0
    assert sequence.titre is None and sequence.description is None
    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "titres_proposes"
        )
    ).one()
    assert ligne.details["rejetees"] == 1


def test_rien_si_l_option_n_est_pas_cochee(db):
    archive, _ = _archive(db, titres=False)
    generateur = Generateur([])
    assert proposer_fiches(db, archive.id, generateur) == 0
    assert generateur.messages == []


def test_sequence_validee_non_touchee_et_sans_parole_sourcee(db):
    archive, [validee, muette] = _archive(db, sequences=2)
    validee.titre = "Titre de l'archiveur"
    validee.validations = {"titres": {"par": "x", "le": "2026-11-18"}}
    for g in db.scalars(select(Segment).where(Segment.sequence_id == muette.id)):
        db.delete(g)
    db.flush()
    generateur = Generateur([])

    # Sans parole : aucun appel au modèle (rien à lire), mais une proposition tirée
    # de l'archive (titre, lieu, année, minutage), jamais inventée (règle 7).
    assert proposer_fiches(db, archive.id, generateur) == 1
    assert generateur.messages == []
    assert validee.titre == "Titre de l'archiveur"
    assert muette.titre == f"{archive.titre}, partie {muette.numero}"
    assert archive.titre in muette.description
    assert "Aucune parole transcrite" in muette.description


# --- Propositions gardées pour la mesure (M-05) --------------------------------------


def test_proposition_gardee_meme_si_l_archiveur_corrige(db):
    archive, [redigee, muette] = _archive(db, sequences=2)
    for g in db.scalars(select(Segment).where(Segment.sequence_id == muette.id)):
        db.delete(g)
    db.flush()
    assert proposer_fiches(db, archive.id, Generateur([_reponse()])) == 2
    propose = redigee.titre

    # L'archiveur corrige en C6, puis signe.
    redigee.titre = "Henri Tasso, maire"
    redigee.statut = muette.statut = "publiee"
    db.flush()

    ligne = db.scalars(
        select(Journal).where(
            Journal.objet_id == str(archive.id), Journal.action == "titres_proposes"
        )
    ).one()
    gardees = {p["sequence_id"]: p for p in ligne.details["propositions"]}
    assert gardees[str(redigee.id)]["titre"] == propose
    assert gardees[str(redigee.id)]["par_ia"] is True
    assert gardees[str(muette.id)]["par_ia"] is False

    # La requête de la mesure retrouve la proposition et la version signée.
    sql = (
        Path(__file__).resolve().parents[2] / "scripts" / "mesure_titres.sql"
    ).read_text(encoding="utf-8")
    requete = sql[sql.index("WITH derniere") : sql.rindex(") TO STDOUT")]
    lignes = {
        str(r.sequence_id): r
        for r in db.connection().exec_driver_sql(requete.replace("%", "%%")).all()
    }
    assert lignes[str(redigee.id)].titre_propose == propose
    assert lignes[str(redigee.id)].titre_valide == "Henri Tasso, maire"
    assert lignes[str(redigee.id)].par_ia == "true"
    assert lignes[str(muette.id)].par_ia == "false"


# --- Appel au serveur et étape du pipeline ---------------------------------------------


def test_requete_envoyee_au_serveur_local(monkeypatch):
    envoyee = {}

    class Reponse:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self):
            return json.dumps(
                {"choices": [{"message": {"content": _reponse()}}]}
            ).encode()

    def ouvrir(requete, timeout):
        envoyee["url"] = requete.full_url
        envoyee["corps"] = json.loads(requete.data)
        return Reponse()

    monkeypatch.setattr(fiches.settings, "llm_url", "http://llm:8080")
    monkeypatch.setattr(fiches.urllib.request, "urlopen", ouvrir)

    assert json.loads(fiches.generer_llama_cpp("consigne", "message"))["titre"]
    assert envoyee["url"] == "http://llm:8080/v1/chat/completions"
    assert envoyee["corps"]["response_format"]["schema"] == fiches.SCHEMA
    assert envoyee["corps"]["temperature"] <= 0.3


def test_modele_injoignable_l_etape_passe_sans_rien_bloquer(db, monkeypatch):
    archive, [sequence] = _archive(db)

    def injoignable(requete, timeout):
        raise urllib.error.URLError("Connection refused")

    monkeypatch.setattr(fiches.urllib.request, "urlopen", injoignable)
    ctx = taches.Contexte(db=db, archive=archive, dossier=None)

    message = taches.etape_titres(ctx)

    assert "injoignable" in message
    assert sequence.titre is None


def test_consigne_recopiee_comme_titre_rejetee():
    # Vu en vrai avec le petit modèle : il a répondu « 60 caractères au plus » comme titre.
    assert (
        lire_fiche(_reponse(titre="60 caractères au plus"), TRANSCRIPTION, None) is None
    )


def test_description_qui_recopie_la_transcription_rejetee():
    copie = _reponse(description=TRANSCRIPTION)
    assert lire_fiche(copie, TRANSCRIPTION, None) is None
    # Un vrai résumé, qui reprend quelques mots, est accepté.
    assert lire_fiche(_reponse(), TRANSCRIPTION, None) is not None


def test_un_exemple_guide_le_modele(monkeypatch):
    envoye = {}

    class Reponse:
        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def read(self):
            return json.dumps({"choices": [{"message": {"content": "{}"}}]}).encode()

    def ouvrir(requete, timeout):
        envoye.update(json.loads(requete.data))
        return Reponse()

    monkeypatch.setattr(fiches.urllib.request, "urlopen", ouvrir)
    fiches.generer_llama_cpp(fiches.CONSIGNE, "message")
    roles = [m["role"] for m in envoye["messages"]]
    assert roles == ["system", "user", "assistant", "user"]
    assert json.loads(envoye["messages"][2]["content"])["titre"]
