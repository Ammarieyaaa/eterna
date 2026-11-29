"""Tests du chargement des archives de démo (CD-03), sans API ni vidéo réelle."""

import json
from pathlib import Path

import charger_demo as c
import pytest


def _lot(dossier: Path, archives: list[dict]) -> Path:
    dossier.mkdir(parents=True, exist_ok=True)
    for a in archives:
        nom = a.get("fichier")
        if nom and "/" not in nom and not (dossier / nom).exists():
            (dossier / nom).write_bytes(b"faux media")
    (dossier / "demo.json").write_text(
        json.dumps({"archives": archives}, ensure_ascii=False), encoding="utf-8"
    )
    return dossier


def _archive(**champs) -> dict:
    return {
        "fichier": "documentaliste.mp4",
        "titre": "Entretien avec un documentaliste en chef",
        "annee": 2026,
        "lieu": "Tunis, Tunisie",
        "langues": ["derja", "fr"],
        "intervenant": "Un documentaliste en chef",
        "accord_ecrit": True,
        **champs,
    }


def test_lot_valide(tmp_path):
    entrees = c.lire_lot(_lot(tmp_path / "demo", [_archive()]))
    assert [e.titre for e in entrees] == ["Entretien avec un documentaliste en chef"]
    assert entrees[0].options["restauration"] is False  # décochée par défaut


@pytest.mark.parametrize("accord", [False, None, "true", 1, "oui"])
def test_sans_accord_ecrit_tout_le_lot_est_refuse(tmp_path, accord):
    archives = [_archive(), _archive(titre="Un chercheur", fichier="chercheur.mp4")]
    if accord is None:
        del archives[1]["accord_ecrit"]
    else:
        archives[1]["accord_ecrit"] = accord
    with pytest.raises(c.LotRefuse, match="pas d'accord écrit"):
        c.lire_lot(_lot(tmp_path / "demo", archives))


def test_intervenant_obligatoire(tmp_path):
    with pytest.raises(c.LotRefuse, match="intervenant"):
        c.lire_lot(_lot(tmp_path / "demo", [_archive(intervenant=" ")]))


def test_fichier_hors_du_dossier_refuse(tmp_path):
    (tmp_path / "ailleurs.mp4").write_bytes(b"x")
    with pytest.raises(c.LotRefuse, match="directement dans"):
        c.lire_lot(_lot(tmp_path / "demo", [_archive(fichier="../ailleurs.mp4")]))


def test_format_et_fichier_manquant(tmp_path):
    dossier = _lot(
        tmp_path / "demo",
        [_archive(fichier="notes.txt"), _archive(titre="Autre", fichier="absent.mp4")],
    )
    (
        dossier / "absent.mp4"
    ).unlink()  # _lot crée les fichiers cités : on retire celui-ci
    with pytest.raises(c.LotRefuse) as refus:
        c.lire_lot(dossier)
    assert "format non accepté" in str(refus.value)
    assert "introuvable" in str(refus.value)


def test_titres_en_double_refuses(tmp_path):
    with pytest.raises(c.LotRefuse, match="double"):
        c.lire_lot(_lot(tmp_path / "demo", [_archive(), _archive(fichier="autre.mp4")]))


def test_dossier_dans_le_depot_refuse():
    with pytest.raises(c.LotRefuse, match="dans le dépôt"):
        c.lire_lot(c.RACINE_DEPOT / "docs")


def test_champs_du_depot_mentionnent_l_accord(tmp_path):
    [entree] = c.lire_lot(_lot(tmp_path / "demo", [_archive(description="Entretien.")]))
    champs = c.champs_depot(entree)
    assert champs["description"] == (
        "Entretien. Enregistré avec l'accord écrit de l'intervenant (Un documentaliste en chef)."
    )
    assert champs["langues"] == "derja, fr"
    assert champs["conditions_acceptees"] == "true"
    assert json.loads(champs["options"])["sous_titres"] is True


def test_verifier_n_envoie_rien(tmp_path, capsys):
    dossier = _lot(tmp_path / "demo", [_archive()])
    assert c.main(["--dossier", str(dossier), "--verifier"]) == 0
    assert "1 archive(s) avec accord écrit" in capsys.readouterr().out


def test_lot_refuse_code_de_sortie(tmp_path, capsys):
    dossier = _lot(tmp_path / "demo", [_archive(accord_ecrit=False)])
    assert c.main(["--dossier", str(dossier), "--verifier"]) == 2
    assert "Lot refusé" in capsys.readouterr().err


class ApiSimulee:
    def __init__(self, deja=()):
        self.deja = list(deja)
        self.envois = []

    def json(self, methode, chemin, donnees=None):
        if chemin == "/comptes/connexion":
            return {"role": "archiveur"}
        if chemin == "/archives":
            return self.deja
        return {
            "statut_archive": "a_verifier",
            "progression": 100,
            "etapes": [{"etape": "transcription", "statut": "terminee"}],
        }

    def multipart(self, chemin, champs, fichier):
        self.envois.append(champs["titre"])
        return {"id": "a1", "empreinte_sha256": "0" * 64}


def test_relance_sans_doublon(tmp_path):
    entrees = c.lire_lot(
        _lot(
            tmp_path / "demo",
            [_archive(), _archive(titre="Un chercheur", fichier="chercheur.mp4")],
        )
    )
    api = ApiSimulee(
        deja=[
            {
                "id": "x",
                "titre": "Entretien avec un documentaliste en chef",
                "statut": "a_verifier",
            }
        ]
    )
    assert c.charger(entrees, api, "a@exemple.org", "mdp", 5) == 0
    assert api.envois == ["Un chercheur"]
