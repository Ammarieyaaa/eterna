"""Tests de la mesure M-02 (sans API : la recherche est simulée)."""

import json
from pathlib import Path

import mesure_recherche as m
import pytest


def _fichier(
    tmp_path: Path, requetes: list[dict], ecrites_le: str = "2026-11-19"
) -> Path:
    chemin = tmp_path / "requetes.json"
    chemin.write_text(
        json.dumps(
            {"ecrites_le": ecrites_le, "requetes": requetes}, ensure_ascii=False
        ),
        encoding="utf-8",
    )
    return chemin


def _vingt() -> list[dict]:
    return [
        {
            "id": f"R{i:02d}",
            "texte": f"requête {i}",
            "attendues": [{"titre": f"Séquence {i}"}],
        }
        for i in range(1, 21)
    ]


def test_le_fichier_du_depot_est_lisible_et_garde_la_requete_de_demo():
    donnees = json.loads(m.REQUETES.read_text(encoding="utf-8"))
    assert len(donnees["requetes"]) == m.NOMBRE_REQUETES
    assert donnees["requetes"][0]["texte"] == (
        "un archiviste qui explique pourquoi des recherches sont abandonnées"
    )


def test_refuse_de_mesurer_un_fichier_incomplet(tmp_path: Path):
    requetes = _vingt()
    requetes[4]["attendues"] = [{"titre": "à compléter"}]
    requetes[7]["texte"] = "à compléter"
    with pytest.raises(SystemExit) as erreur:
        m.lire_requetes(_fichier(tmp_path, requetes, ecrites_le="à compléter"))
    message = str(erreur.value)
    assert "R05 : séquence attendue" in message
    assert "R08 : texte" in message
    assert "ecrites_le" in message


def test_refuse_moins_de_vingt_requetes(tmp_path: Path):
    with pytest.raises(SystemExit, match="19 requêtes au lieu de 20"):
        m.lire_requetes(_fichier(tmp_path, _vingt()[:19]))


def test_empreinte_du_fichier(tmp_path: Path):
    chemin = _fichier(tmp_path, _vingt())
    requetes, empreinte = m.lire_requetes(chemin)
    assert len(requetes) == 20 and len(empreinte) == 64


def test_correspondance_par_id_ou_par_titre():
    attendues = [{"titre": "Documentaliste en chef : les recherches abandonnées"}, {"id": "abc"}]
    assert m.correspond(
        {"id": "x", "titre": "documentaliste en chef :  les recherches abandonnées"}, attendues
    )
    assert m.correspond({"id": "abc", "titre": "autre"}, attendues)
    assert not m.correspond({"id": "x", "titre": "Documentaliste en chef"}, attendues)


def test_scores_top3_top1_et_rang_moyen(monkeypatch):
    requetes = [m.Requete(f"R{i}", f"q{i}", [{"titre": "bonne"}]) for i in range(1, 5)]
    pages = {
        "q1": [{"titre": "bonne"}],
        "q2": [{"titre": "a"}, {"titre": "b"}, {"titre": "bonne"}],
        "q3": [{"titre": "a"}, {"titre": "b"}, {"titre": "c"}, {"titre": "bonne"}],
        "q4": [{"titre": "a"}],
    }
    monkeypatch.setattr(m, "chercher", lambda _url, texte: pages[texte])
    issues = m.mesurer("http://api", requetes, pause_s=0)
    assert [i.rang for i in issues] == [1, 3, 4, None]
    s = m.scores(issues)
    assert (s["top1"], s["top3"], s["dans_la_page"]) == (1, 2, 3)
    assert s["rang_moyen"] == pytest.approx(8 / 3)

    texte = m.rapport(issues, "f" * 64, "2026-11-19")
    assert "**2 / 4 (50 %)**" in texte
    assert "Requêtes ratées (hors du top 3) : 2." in texte
    assert "R3 « q3 » | 4 | a ; b ; c" in texte
    assert "R4 « q4 » | absente | a" in texte
