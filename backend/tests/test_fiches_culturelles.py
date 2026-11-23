"""P-15 · Fiche culturelle : qui la demande, qui la voit, qui la retire, et le journal."""

import hashlib
import uuid
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_recherche import publier  # même dossier (rootdir des tests)

from app.api import fiches_culturelles as api_fiches
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, FicheCulturelle, Journal, Sequence, Utilisateur
from app.models.base import maintenant_utc

URL = "/sequences/{}/fiche-culturelle"


def _compte(db, role, nom="Nadia") -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=nom,
        role=role,
        mot_de_passe_hash="x",
    )
    db.add(u)
    db.flush()
    return u


class FausseFile:
    def __init__(self, erreur=None):
        self.taches, self.erreur = [], erreur

    def enqueue(self, nom, *args, **_):
        if self.erreur:
            raise self.erreur
        self.taches.append((nom, args))
        return type("Tache", (), {"id": "tache-1"})()


@pytest.fixture
def client(db):
    file = FausseFile()
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[api_fiches.file_fiches] = lambda: file
    limiter.reset()

    def _client(utilisateur):
        app.dependency_overrides[utilisateur_courant] = lambda: utilisateur
        c = TestClient(app)
        c.file = file
        return c

    try:
        yield _client
    finally:
        app.dependency_overrides.clear()
        limiter.reset()


def _archiveur_de(db, sequence: Sequence) -> Utilisateur:
    archive = db.get(Archive, sequence.archive_id)
    return db.get(Utilisateur, archive.proprietaire_id)


def _journal(db, action, sequence):
    # Seulement les lignes de cette séquence : la base locale peut en contenir d'autres.
    requete = select(Journal).where(
        Journal.action == action, Journal.objet_id == str(sequence.id)
    )
    return db.scalars(requete).all()


def _prete(db, sequence, createur, validee=True, **champs) -> FicheCulturelle:
    """Une fiche prête ; validée par l'archiveur par défaut (PX-05)."""
    if validee:
        champs.setdefault("validee_par", _archiveur_de(db, sequence).id)
        champs.setdefault("validee_le", maintenant_utc())
    champs.setdefault(
        "affirmations",
        [{"texte": "Une phrase sourcée.", "source": "W1", "citation": "c"}],
    )
    champs.setdefault(
        "sources", [{"id": "W1", "type": "wikipedia", "titre": "Chéchia"}]
    )
    fiche = FicheCulturelle(
        sequence_id=sequence.id,
        demandeur_id=createur.id,
        statut="prete",
        prete_le=maintenant_utc(),
        **champs,
    )
    db.add(fiche)
    db.flush()
    return fiche


DEUX_REPERES = {
    "affirmations": [
        {"texte": "La chéchia est un couvre-chef.", "source": "W1", "citation": "c"},
        {"texte": "Un souk est un marché.", "source": "W2", "citation": "s"},
    ],
    "sources": [
        {"id": "W1", "type": "wikipedia", "titre": "Chéchia"},
        {"id": "W2", "type": "wikipedia", "titre": "Souk"},
    ],
}


# --- Demander ------------------------------------------------------------------------


def test_le_createur_demande_mise_en_file_et_journal(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    c = client(createur)

    r = c.post(URL.format(sequence.id))
    assert r.status_code == 202
    assert r.json()["statut"] == "en_cours"
    (nom, (fiche_id,)) = c.file.taches[0]
    assert nom == "fiche_culturelle.preparer_fiche_culturelle"
    fiche = db.get(FicheCulturelle, uuid.UUID(fiche_id))
    assert fiche.demandeur_id == createur.id and fiche.sequence_id == sequence.id
    (ligne,) = _journal(db, "fiche_culturelle.demandee", sequence)
    assert ligne.acteur == str(createur.id) and ligne.details["fiche_id"] == fiche_id

    # Une deuxième demande renvoie la même fiche, sans nouvelle tâche.
    assert c.post(URL.format(sequence.id)).json()["id"] == fiche_id
    assert len(c.file.taches) == 1

    lue = c.get(URL.format(sequence.id)).json()
    assert lue["peut_demander"] is True and lue["fiche"]["statut"] == "en_cours"


@pytest.mark.parametrize("role", ["archiveur", "admin"])
def test_seul_un_createur_demande(db, client, role):
    sequence = publier(db, ["On allait au souk."])
    r = client(_compte(db, role)).post(URL.format(sequence.id))
    assert r.status_code == 403


def test_sequence_non_visible_404(db, client):
    sequence = publier(db, ["On allait au souk."])
    sequence.statut = "brouillon"  # règle 1 : pas encore signée
    db.flush()
    c = client(_compte(db, "createur"))
    assert c.post(URL.format(sequence.id)).status_code == 404
    assert c.get(URL.format(sequence.id)).status_code == 404
    assert c.post(URL.format(uuid.uuid4())).status_code == 404


def test_file_injoignable_503_et_relancable(db, client):
    sequence = publier(db, ["On allait au souk."])
    c = client(_compte(db, "createur"))
    c.file.erreur = ConnectionError("redis arrêté")
    assert c.post(URL.format(sequence.id)).status_code == 503
    requete = select(FicheCulturelle).where(FicheCulturelle.sequence_id == sequence.id)
    [fiche] = db.scalars(requete).all()
    assert fiche.statut == "echec"


def test_nouvel_essai_apres_un_echec(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = FicheCulturelle(
        sequence_id=sequence.id,
        demandeur_id=createur.id,
        statut="echec",
        remarque="Le modèle local ne répond pas.",
    )
    db.add(fiche)
    db.flush()
    c = client(createur)
    r = c.post(URL.format(sequence.id))
    assert r.status_code == 202 and r.json()["id"] == str(fiche.id)
    assert fiche.statut == "en_cours" and fiche.remarque is None
    assert len(c.file.taches) == 1


def test_fiche_vide_refaite_a_la_demande(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = FicheCulturelle(
        sequence_id=sequence.id, demandeur_id=createur.id, statut="vide"
    )
    db.add(fiche)
    db.flush()
    c = client(createur)
    assert c.post(URL.format(sequence.id)).status_code == 202
    assert fiche.statut == "en_cours" and len(c.file.taches) == 1


def test_preparation_perdue_devient_un_echec(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = FicheCulturelle(sequence_id=sequence.id, demandeur_id=createur.id)
    db.add(fiche)
    db.flush()
    fiche.cree_le = maintenant_utc() - timedelta(minutes=20)
    db.flush()
    lue = client(createur).get(URL.format(sequence.id)).json()["fiche"]
    assert lue["statut"] == "echec" and "trop de temps" in lue["remarque"]


# --- Qui la voit ---------------------------------------------------------------------


def test_un_autre_createur_ne_voit_pas_la_fiche(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur"))
    autre = client(_compte(db, "createur", nom="Karim")).get(URL.format(sequence.id))
    assert autre.status_code == 200
    assert autre.json()["fiche"] is None and autre.json()["peut_demander"] is True


def test_le_createur_voit_sa_fiche_et_ses_sources(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    _prete(db, sequence, createur)
    fiche = client(createur).get(URL.format(sequence.id)).json()["fiche"]
    assert fiche["statut"] == "prete"
    assert fiche["affirmations"][0]["source"] == "W1"
    assert fiche["sources"][0]["titre"] == "Chéchia"


def test_l_archiveur_et_l_equipe_voient_toutes_les_fiches(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur", nom="Nadia"))
    _prete(db, sequence, _compte(db, "createur", nom="Karim"))
    for compte in (_archiveur_de(db, sequence), _compte(db, "admin")):
        vue = client(compte).get(URL.format(sequence.id)).json()
        assert vue["controle"] is True and vue["peut_demander"] is False
        assert sorted(f["demandeur"] for f in vue["fiches"]) == ["Karim", "Nadia"]


def test_un_autre_archiveur_ne_controle_pas(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur"))
    c = client(_compte(db, "archiveur"))
    vue = c.get(URL.format(sequence.id)).json()
    assert vue["controle"] is False and vue["fiche"] is None
    assert c.post(URL.format(sequence.id) + "/retrait").status_code == 404


# --- Validation par l'archiveur (PX-05) ----------------------------------------------


def _valider(c, sequence, fiche, ecarter=()):
    return c.post(
        URL.format(sequence.id) + f"/{fiche.id}/validation",
        json={"ecarter": list(ecarter)},
    )


def test_avant_validation_le_createur_ne_voit_aucun_repere(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    _prete(db, sequence, createur, validee=False)
    c = client(createur)

    fiche = c.get(URL.format(sequence.id)).json()["fiche"]
    assert fiche["statut"] == "a_valider" and fiche["validee"] is False
    assert fiche["affirmations"] == [] and fiche["sources"] == []
    r = _pdf(c, sequence)
    assert r.status_code == 409 and "validation" in r.json()["detail"]
    assert _journal(db, "fiche_culturelle.pdf", sequence) == []
    # Redemander ne relance rien : la fiche attend l'archiveur.
    assert c.post(URL.format(sequence.id)).json()["statut"] == "a_valider"
    assert c.file.taches == []


def test_l_archiveur_voit_la_fiche_a_relire(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur"), validee=False, **DEUX_REPERES)
    vue = client(_archiveur_de(db, sequence)).get(URL.format(sequence.id)).json()
    (fiche,) = vue["fiches"]
    assert fiche["statut"] == "prete" and fiche["validee"] is False
    assert [a["source"] for a in fiche["affirmations"]] == ["W1", "W2"]


def test_l_archiveur_ecarte_un_repere_et_valide(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = _prete(db, sequence, createur, validee=False, **DEUX_REPERES)
    archiveur = _archiveur_de(db, sequence)

    r = _valider(client(archiveur), sequence, fiche, ecarter=["W2"])
    assert r.status_code == 200 and r.json()["validee"] is True
    assert fiche.validee_par == archiveur.id and fiche.validee_le is not None
    (ligne,) = _journal(db, "fiche_culturelle.validee", sequence)
    assert ligne.acteur == str(archiveur.id)
    assert ligne.details == {"fiche_id": str(fiche.id), "gardes": 1, "ecartes": ["W2"]}

    vue = client(createur).get(URL.format(sequence.id)).json()["fiche"]
    assert vue["statut"] == "prete"
    assert [a["source"] for a in vue["affirmations"]] == ["W1"]
    assert [s["id"] for s in vue["sources"]] == ["W1"]  # plus de source orpheline
    assert _pdf(client(createur), sequence).status_code == 200


def test_tout_ecarter_donne_une_fiche_vide_qui_n_est_pas_refaite(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = _prete(db, sequence, createur, validee=False, **DEUX_REPERES)
    _valider(client(_archiveur_de(db, sequence)), sequence, fiche, ["W1", "W2"])
    assert fiche.statut == "vide" and fiche.affirmations == []

    c = client(createur)
    vue = c.get(URL.format(sequence.id)).json()["fiche"]
    assert vue["statut"] == "vide" and vue["validee"] is True
    assert "écarté" in vue["remarque"]
    c.post(URL.format(sequence.id))
    assert c.file.taches == []  # la décision de l'archiveur tient


def test_l_equipe_peut_valider(db, client):
    sequence = publier(db, ["On allait au souk."])
    fiche = _prete(db, sequence, _compte(db, "createur"), validee=False)
    assert _valider(client(_compte(db, "admin")), sequence, fiche).status_code == 200


def test_seul_l_archiveur_de_la_sequence_valide(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = _prete(db, sequence, createur, validee=False)
    for compte in (createur, _compte(db, "archiveur", nom="Autre")):
        assert _valider(client(compte), sequence, fiche).status_code == 404
    assert fiche.validee_le is None
    assert _journal(db, "fiche_culturelle.validee", sequence) == []


def test_validation_refusee_si_deja_faite_pas_prete_ou_repere_inconnu(db, client):
    sequence = publier(db, ["On allait au souk."])
    c = client(_archiveur_de(db, sequence))
    deja = _prete(db, sequence, _compte(db, "createur"))
    assert _valider(c, sequence, deja).status_code == 409

    en_cours = _prete(db, sequence, _compte(db, "createur", nom="K"), validee=False)
    en_cours.statut = "en_cours"
    db.flush()
    assert _valider(c, sequence, en_cours).status_code == 409

    fiche = _prete(db, sequence, _compte(db, "createur", nom="L"), validee=False)
    assert _valider(c, sequence, fiche, ["W9"]).status_code == 422
    assert fiche.validee_le is None

    autre = publier(db, ["Autre séquence."])
    assert _valider(c, autre, fiche).status_code == 404


# --- Retrait -------------------------------------------------------------------------


def test_l_archiveur_retire_et_plus_aucune_fiche_ensuite(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    fiche = _prete(db, sequence, createur)
    archiveur = _archiveur_de(db, sequence)

    r = client(archiveur).post(URL.format(sequence.id) + "/retrait")
    assert r.status_code == 200 and r.json()["fiches"] == 1
    assert fiche.statut == "retiree" and fiche.retiree_par == archiveur.id
    (ligne,) = _journal(db, "fiche_culturelle.retiree", sequence)
    assert ligne.acteur == str(archiveur.id)

    c = client(createur)
    vue = c.get(URL.format(sequence.id)).json()
    assert vue["retiree"] is True and vue["fiche"] is None
    assert vue["peut_demander"] is False
    r = c.post(URL.format(sequence.id))
    assert r.status_code == 409 and "retiré" in r.json()["detail"]
    assert c.file.taches == []


def test_retrait_sans_fiche_404(db, client):
    sequence = publier(db, ["On allait au souk."])
    r = client(_archiveur_de(db, sequence)).post(URL.format(sequence.id) + "/retrait")
    assert r.status_code == 404


# --- PDF vérifiable ------------------------------------------------------------------


def _pdf(c, sequence):
    return c.get(URL.format(sequence.id) + ".pdf")


def test_pdf_protege_journalise_et_verifiable(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    _prete(db, sequence, createur)
    c = client(createur)

    r = _pdf(c, sequence)
    assert r.status_code == 200 and r.headers["content-type"] == "application/pdf"
    assert "attachment" in r.headers["content-disposition"]
    assert r.content.startswith(b"%PDF") and b"/Encrypt" in r.content

    (ligne,) = _journal(db, "fiche_culturelle.pdf", sequence)
    empreinte = hashlib.sha256(r.content).hexdigest()
    assert ligne.details["empreinte_fichier"] == empreinte
    code = ligne.details["code"]

    par_code = c.get(f"/verification/documents/{code.lower()}").json()
    assert par_code["valable"] is True
    assert par_code["affirmations"][0]["texte"] == "Une phrase sourcée."
    assert createur.nom not in str(par_code)  # jamais qui a demandé
    assert c.get(f"/verification/fichiers/{empreinte}").json()["code"] == code

    # Un seul octet changé, ou un code inventé : pas authentique.
    modifie = hashlib.sha256(r.content + b" ").hexdigest()
    assert c.get(f"/verification/fichiers/{modifie}").status_code == 404
    assert c.get("/verification/documents/ETR-FC-FAUX").status_code == 404


def test_verification_publique_sans_compte(db, client):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    _prete(db, sequence, createur)
    _pdf(client(createur), sequence)
    (ligne,) = _journal(db, "fiche_culturelle.pdf", sequence)
    app.dependency_overrides.pop(utilisateur_courant)
    r = TestClient(app).get(f"/verification/documents/{ligne.details['code']}")
    assert r.status_code == 200 and r.json()["valable"] is True


def test_pdf_seulement_pour_le_createur_de_la_fiche(db, client):
    sequence = publier(db, ["On allait au souk."])
    _prete(db, sequence, _compte(db, "createur"))
    assert _pdf(client(_compte(db, "createur", "Karim")), sequence).status_code == 404
    assert _pdf(client(_archiveur_de(db, sequence)), sequence).status_code == 403
    assert _journal(db, "fiche_culturelle.pdf", sequence) == []


@pytest.mark.parametrize("cause", ["fiche_retiree", "sequence_bloquee"])
def test_document_plus_valable_sans_montrer_le_contenu(db, client, cause):
    sequence = publier(db, ["On allait au souk."])
    createur = _compte(db, "createur")
    _prete(db, sequence, createur)
    _pdf(client(createur), sequence)
    (ligne,) = _journal(db, "fiche_culturelle.pdf", sequence)
    if cause == "fiche_retiree":
        client(_archiveur_de(db, sequence)).post(URL.format(sequence.id) + "/retrait")
    else:
        sequence.statut = "bloquee"  # règle 10
        db.flush()
    c = client(createur)
    vue = c.get(f"/verification/documents/{ligne.details['code']}").json()
    assert vue["valable"] is False and "affirmations" not in vue
    assert _pdf(c, sequence).status_code in (404, 409)


def test_ecriture_arabe_liee_de_droite_a_gauche():
    from app.services.texte_arabe import lier, lignes_visuelles

    assert [ord(c) for c in lier("باب")] == [0xFE91, 0xFE8E, 0xFE8F]
    assert lier("لا") == "\ufefb"  # ligature lam-alef
    assert lier("بَاب") == lier("باب")  # sans voyelles brèves
    assert lignes_visuelles("باب", 99, len) == [lier("باب")[::-1]]
    # Le latin et les nombres gardent leur sens, la coupe suit l'ordre de lecture.
    assert lignes_visuelles("باب sport 2026", 99, len) == [
        "sport 2026 " + lier("باب")[::-1]
    ]
    assert lignes_visuelles("باب سور", 4, len) == [
        lier("باب")[::-1],
        lier("سور")[::-1],
    ]


def test_texte_du_pdf_reste_echappe():
    from reportlab.lib.styles import ParagraphStyle

    from app.services.pdf_fiche import pour_pdf

    for police in ("Helvetica", "Eterna"):
        style = ParagraphStyle("essai", fontName=police, fontSize=8)
        assert "<b>" not in pour_pdf("<b>gras</b>", style)
    sans_police = ParagraphStyle("essai", fontName="Helvetica", fontSize=8)
    assert "[…]" in pour_pdf("porte (باب)", sans_police)  # sans DejaVu : omission


def test_ecriture_arabe_omise_proprement():
    from app.services.pdf_fiche import sans_arabe

    phrase = "Bab Souika (arabe : باب سويقة) est une porte."
    assert sans_arabe(phrase) == "Bab Souika (arabe : […]) est une porte."


def test_ecriture_absente_de_la_police_remplacee():
    from app.services.pdf_fiche import _polices, sans_glyphes_absents

    normale, _ = _polices()
    if normale != "Eterna":
        pytest.skip("police DejaVu absente")
    phrase = "Hannibal Barca (en phénicien : 𐤇𐤍𐤁𐤏𐤋 𐤁𐤓𐤒, « foudre ») est né à Carthage."
    assert sans_glyphes_absents(phrase, normale) == (
        "Hannibal Barca (en phénicien : […], « foudre ») est né à Carthage."
    )
    # L'arabe, le français et le berbère (tifinagh) restent.
    for texte in ("Sfax (arabe : صفاقس)", "Élève à Tunis", "seksu ⵙⴽⵙⵓ"):
        assert sans_glyphes_absents(texte, normale) == texte
