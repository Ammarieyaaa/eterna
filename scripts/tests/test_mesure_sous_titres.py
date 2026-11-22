"""Tests de la mesure M-04 : référence relue, calcul par langue, sans modèle."""

from pathlib import Path

import mesure_sous_titres as m
import pytest

ENTETE = "\t".join(m.COLONNES)


def _fichier(tmp_path: Path, lignes: list[str]) -> Path:
    chemin = tmp_path / "reference.tsv"
    chemin.write_text("\n".join([ENTETE, *lignes]) + "\n", encoding="utf-8")
    return chemin


def _vingt(langue: str = "derja") -> list[str]:
    return [f"{langue}\tphrase {i}\ttraduction {i}\tA\tB" for i in range(20)]


def test_reference_complete_lue(tmp_path):
    phrases = m.lire_reference(_fichier(tmp_path, _vingt()))
    assert len(phrases) == 20
    assert phrases[0] == m.Phrase("derja", "phrase 0", "traduction 0")


@pytest.mark.parametrize(
    ("ligne", "raison"),
    [
        ("derja\tphrase\t\tA\tB", "colonne vide"),
        ("derja\tphrase\ttraduction\tA\ta", "qui a traduit"),
        ("fr\tphrase\ttraduction\tA\tB", "déjà en français"),
    ],
)
def test_reference_refusee(tmp_path, ligne, raison):
    with pytest.raises(SystemExit, match=raison):
        m.lire_reference(_fichier(tmp_path, [*_vingt()[:19], ligne]))


def test_trop_peu_de_phrases(tmp_path):
    with pytest.raises(SystemExit, match="au moins 20"):
        m.lire_reference(_fichier(tmp_path, _vingt()[:5]))


def test_reference_dans_le_depot_refusee(monkeypatch, tmp_path):
    (tmp_path / ".git").mkdir()
    monkeypatch.setattr(m, "RACINE", tmp_path)
    with pytest.raises(SystemExit, match="hors du dépôt"):
        m.lire_reference(_fichier(tmp_path, _vingt()))


def test_score_par_langue_et_au_total():
    phrases = [m.Phrase("ar", "x", "bon"), m.Phrase("en", "y", "bon")]

    def traduire(textes, langue):
        return ["bon" if langue == "ar" else "faux"] * len(textes)

    def noter(produit, reference):
        justes = sum(p == r for p, r in zip(produit, reference, strict=True))
        return 100 * justes / len(produit)

    tableau, detail = m.mesurer(phrases, traduire, noter, "2026-11-22")
    assert "| ar | 1 | 100,0 |" in tableau
    assert "| en | 1 | 0,0 |" in tableau
    assert "| **Total** | **2** | **50,0** |" in tableau
    assert "0,0\ten\ty\tbon\tfaux" in detail
