"""D1, D3, D5, D6 : vérification des archiveurs, finances, virements, journal lisible."""

import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from test_recherche import publier  # même dossier (rootdir des tests)

from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.main import app
from app.models import Archive, Journal, Licence, Utilisateur, Virement
from app.models.base import maintenant_utc
from app.services import signature


def _utilisateur(db, role, **champs) -> Utilisateur:
    u = Utilisateur(
        email=f"{role}-{uuid.uuid4().hex[:8]}@exemple.org",
        nom=f"{role} test",
        role=role,
        mot_de_passe_hash="x",
        **champs,
    )
    db.add(u)
    db.flush()
    return u


@pytest.fixture
def http(db):
    app.dependency_overrides[get_db] = lambda: db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()


def _en_tant_que(u):
    app.dependency_overrides[utilisateur_courant] = lambda: u


def test_verifier_un_archiveur(http, db):
    nouveau = _utilisateur(
        db, "archiveur", organisation="Corniche", statut_verification="a_verifier"
    )
    admin = _utilisateur(db, "admin")
    _en_tant_que(_utilisateur(db, "createur"))
    assert http.get("/admin/archiveurs").status_code == 403

    _en_tant_que(admin)
    liste = http.get("/admin/archiveurs").json()
    assert str(nouveau.id) in [a["id"] for a in liste["a_verifier"]]
    sans_motif = http.post(
        f"/admin/archiveurs/{nouveau.id}/decision", json={"decision": "refuser"}
    )
    assert sans_motif.status_code == 422
    ok = http.post(
        f"/admin/archiveurs/{nouveau.id}/decision", json={"decision": "valider"}
    )
    assert ok.json()["statut"] == "verifie"
    assert db.scalars(
        select(Journal).where(Journal.action == "archiveur.verifie")
    ).first()


def test_un_archiveur_non_verifie_ne_peut_pas_publier(db):
    archiveur = _utilisateur(db, "archiveur", statut_verification="a_verifier")
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="T",
        langues=["fr"],
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="a_verifier",
    )
    db.add(archive)
    db.flush()
    with pytest.raises(signature.SignatureImpossible, match="vérifié par l'équipe"):
        signature.signer(
            db,
            signature.MagasinMemoire(),
            archive,
            archiveur,
            certifie=True,
            nom_complet="X",
            code="000000",
        )


def _vente(db, sequence_id, createur, prix=40000, statut="active") -> Licence:
    licence = Licence(
        numero=f"ETR-2026-{uuid.uuid4().int % 100000:05d}",
        sequence_id=sequence_id,
        createur_id=createur.id,
        usage="documentaire",
        statut=statut,
        prix_millimes=prix,
        part_archiveur_millimes=prix * 70 // 100,
        part_eterna_millimes=prix - prix * 70 // 100,
        debut=maintenant_utc(),
    )
    db.add(licence)
    db.flush()
    return licence


def test_finances_virements_et_releve(http, db):
    sequence = publier(db, ["Le marché de la médina ouvre tôt."])
    proprietaire = db.get(
        Utilisateur, db.get(Archive, sequence.archive_id).proprietaire_id
    )
    proprietaire.rib = "08006012345678901234"
    createur = _utilisateur(db, "createur")
    _vente(db, sequence.id, createur, 40000)
    _vente(db, sequence.id, createur, 90000)
    _vente(db, sequence.id, createur, 40000, statut="annulee")
    admin = _utilisateur(db, "admin")
    _en_tant_que(admin)

    f = http.get("/admin/finances").json()
    assert f["licences_payantes"]["nombre"] >= 2
    ligne = next(v for v in f["virements"] if v["archiveur_id"] == str(proprietaire.id))
    assert ligne["montant_millimes"] == 28000 + 63000
    assert ligne["rib_fin"] == "1234" and ligne["statut"] == "pret"
    assert f["remboursements"]["nombre"] >= 1

    lance = http.post("/admin/virements", json={"periode": f["periode"]}).json()
    assert lance["simule"] is True and lance["virements"] >= 1
    assert db.scalars(
        select(Virement).where(Virement.archiveur_id == proprietaire.id)
    ).one()
    # Une seconde fois : déjà versé, rien de nouveau.
    apres = http.get("/admin/finances").json()
    assert (
        next(
            v for v in apres["virements"] if v["archiveur_id"] == str(proprietaire.id)
        )["statut"]
        == "verse"
    )

    csv = http.get("/admin/finances.csv")
    assert csv.headers["content-type"].startswith("text/csv")
    assert "Part archiveur (DT)" in csv.text and "63,000" in csv.text


def test_journal_lisible_par_categorie_et_export(http, db):
    admin = _utilisateur(db, "admin")
    archiveur = _utilisateur(db, "archiveur", organisation="Fonds")
    from app.services import journal

    journal.ecrire(
        db, acteur=str(archiveur.id), action="archive.signature", objet=archiveur
    )
    journal.ecrire(db, acteur=str(admin.id), action="connexion.equipe", objet=admin)
    db.flush()
    _en_tant_que(admin)
    signatures = http.get(
        "/admin/journal/lignes", params={"categorie": "signatures"}
    ).json()
    assert {ligne["action"] for ligne in signatures["lignes"]} == {"archive.signature"}
    assert signatures["lignes"][0]["acteur"] == "archiveur test, Fonds"
    assert signatures["chaine_intacte"] is True
    assert (
        http.get("/admin/journal/lignes", params={"categorie": "pirate"}).status_code
        == 422
    )
    export = http.get("/admin/journal.csv")
    assert "connexion.equipe" in export.text


def test_tableau_de_bord(http, db):
    _en_tant_que(_utilisateur(db, "admin"))
    t = http.get("/admin/tableau").json()
    for cle in (
        "archiveurs_actifs",
        "nouveaux_archiveurs_mois",
        "sequences_publiees",
        "virements_a_verser",
        "activite",
    ):
        assert cle in t
