#!/usr/bin/env python
"""Mesure 2 — qualité de la recherche (top 3 / rang moyen).

Lit les 20 requêtes de docs/mesures/requetes.json, appelle GET /recherche pour
chacune, et calcule :
  - score_top3  : part des requêtes dont le titre attendu figure dans les 3
                  premiers résultats (comparaison insensible à la casse et aux
                  accents).
  - rang_moyen  : rang moyen de la bonne séquence parmi toutes les requêtes
                  trouvées (les requêtes ratées comptent comme rang PAR_PAGE + 1,
                  soit une pénalité de 21).

Usage
-----
    python scripts/mesure_recherche.py --url http://localhost:8000
    python scripts/mesure_recherche.py --url http://localhost:8000 --test

Options
-------
    --url URL      URL de base de l'API (défaut : http://localhost:8000)
    --test         Lance les tests unitaires internes (sans réseau) puis quitte
    --aide / -h    Affiche cette aide
"""

from __future__ import annotations

import argparse
import json
import sys
import unicodedata
import unittest
from pathlib import Path
from typing import Any

# ---------------------------------------------------------------------------
# Constantes
# ---------------------------------------------------------------------------

RACINE = Path(__file__).resolve().parent.parent
FICHIER_REQUETES = RACINE / "docs" / "mesures" / "requetes.json"
ROUTE = "/recherche"
PAR_PAGE = 20          # nombre de résultats par page renvoyé par l'API
RANG_ECHEC = PAR_PAGE + 1  # pénalité quand la séquence n'est pas trouvée


# ---------------------------------------------------------------------------
# Utilitaires texte
# ---------------------------------------------------------------------------

def _normaliser(texte: str) -> str:
    """Minuscules sans accents, pour comparaison souple."""
    decompose = unicodedata.normalize("NFKD", texte.lower())
    return "".join(c for c in decompose if not unicodedata.combining(c))


def _contient(titre_attendu: str, titre_resultat: str | None) -> bool:
    """Vrai si titre_resultat contient le titre attendu (ou vice-versa)."""
    if not titre_resultat:
        return False
    a = _normaliser(titre_attendu)
    b = _normaliser(titre_resultat)
    return a in b or b in a


# ---------------------------------------------------------------------------
# Calcul des métriques (logique pure, testable sans réseau)
# ---------------------------------------------------------------------------

def rang_attendu(titre_attendu: str, resultats: list[dict[str, Any]]) -> int:
    """Rang (1-indexé) du premier résultat dont le titre correspond au titre
    attendu, ou RANG_ECHEC si aucun résultat ne correspond."""
    for i, r in enumerate(resultats, start=1):
        if _contient(titre_attendu, r.get("titre")):
            return i
    return RANG_ECHEC


def calculer_metriques(
    requetes: list[dict[str, Any]],
    resultats_par_requete: list[list[dict[str, Any]]],
) -> dict[str, Any]:
    """Calcule score_top3 et rang_moyen depuis les requêtes et leurs résultats.

    Args:
        requetes: liste des requêtes (dicts avec clés "attendu_titre", "requete"…)
        resultats_par_requete: liste parallèle de listes de résultats API

    Returns:
        dict avec les clés score_top3, rang_moyen, detail (liste par requête)
    """
    if not requetes:
        return {"score_top3": 0.0, "rang_moyen": float(RANG_ECHEC), "detail": []}

    total = len(requetes)
    dans_top3 = 0
    somme_rangs = 0
    detail: list[dict[str, Any]] = []

    for req, resultats in zip(requetes, resultats_par_requete):
        titre_attendu = req.get("attendu_titre", "")
        rang = rang_attendu(titre_attendu, resultats)
        est_top3 = rang <= 3
        if est_top3:
            dans_top3 += 1
        somme_rangs += rang
        detail.append(
            {
                "id": req.get("id"),
                "requete": req.get("requete"),
                "attendu_titre": titre_attendu,
                "rang": rang,
                "top3": est_top3,
                "trouve": rang < RANG_ECHEC,
                "titre_premier_resultat": resultats[0].get("titre") if resultats else None,
            }
        )

    score_top3 = dans_top3 / total
    rang_moyen = somme_rangs / total

    return {"score_top3": score_top3, "rang_moyen": rang_moyen, "detail": detail}


# ---------------------------------------------------------------------------
# Appels HTTP (uniquement quand le serveur est actif)
# ---------------------------------------------------------------------------

def _appeler_api(url_base: str, requete: dict[str, Any]) -> list[dict[str, Any]]:
    """Appelle GET /recherche et retourne la liste de résultats (peut être vide).

    Lève urllib.error.URLError / http.client.HTTPException si le serveur est
    inaccessible ; l'appelant gère ce cas.
    """
    import urllib.parse
    import urllib.request

    params: dict[str, str] = {"q": requete["requete"]}
    filtres = requete.get("filtres", {})
    for cle in ("usage", "region", "langue"):
        if filtres.get(cle):
            params[cle] = str(filtres[cle])
    for cle in ("de", "a"):
        if filtres.get(cle) is not None:
            params[cle] = str(filtres[cle])

    url = url_base.rstrip("/") + ROUTE + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=10) as reponse:
        donnees = json.loads(reponse.read().decode())
    return donnees.get("resultats", [])


def mesurer(url_base: str, requetes: list[dict[str, Any]]) -> dict[str, Any]:
    """Lance les 20 requêtes contre l'API et retourne les métriques."""
    resultats_par_requete: list[list[dict[str, Any]]] = []
    erreurs: list[str] = []

    for req in requetes:
        try:
            resultats = _appeler_api(url_base, req)
        except Exception as exc:
            erreurs.append(f"Requête {req.get('id')} : {exc}")
            resultats = []
        resultats_par_requete.append(resultats)

    metriques = calculer_metriques(requetes, resultats_par_requete)
    metriques["erreurs_reseau"] = erreurs
    return metriques


# ---------------------------------------------------------------------------
# Affichage des résultats
# ---------------------------------------------------------------------------

def afficher(metriques: dict[str, Any], url_base: str) -> None:
    """Affiche un rapport lisible dans le terminal."""
    print(f"\n=== Mesure M-02 · qualité de la recherche ===")
    print(f"URL testée : {url_base}{ROUTE}")
    print(f"Requêtes   : {len(metriques['detail'])}")
    score = metriques["score_top3"]
    rang = metriques["rang_moyen"]
    print(f"\nScore top 3  : {score:.1%}  ({sum(1 for d in metriques['detail'] if d['top3'])} / {len(metriques['detail'])})")
    print(f"Rang moyen   : {rang:.2f}  (pénalité {RANG_ECHEC} si absent de la page 1)")

    ratees = [d for d in metriques["detail"] if not d["top3"]]
    if ratees:
        print(f"\nRequêtes ratées ({len(ratees)}) :")
        for d in ratees:
            rang_txt = f"rang {d['rang']}" if d["trouve"] else "absente"
            premier = d["titre_premier_resultat"] or "—"
            print(f"  [{d['id']}] {d['requete'][:60]}")
            print(f"       attendu  : {d['attendu_titre']}")
            print(f"       résultat : {premier[:60]} ({rang_txt})")
    else:
        print("\nToutes les requêtes sont dans le top 3.")

    if metriques.get("erreurs_reseau"):
        print("\nErreurs réseau :")
        for e in metriques["erreurs_reseau"]:
            print(f"  {e}")


# ---------------------------------------------------------------------------
# Tests unitaires (--test)
# ---------------------------------------------------------------------------

class TestCalculMetriques(unittest.TestCase):
    """Tests du calcul top 3 / rang moyen, sans réseau."""

    def _req(self, id_: int, attendu: str) -> dict:
        return {"id": id_, "requete": f"requête {id_}", "attendu_titre": attendu}

    def test_top3_parfait(self) -> None:
        requetes = [self._req(i, f"Titre {i}") for i in range(1, 4)]
        resultats = [
            [{"titre": f"Titre {i}"}, {"titre": "Autre"}]
            for i in range(1, 4)
        ]
        m = calculer_metriques(requetes, resultats)
        self.assertAlmostEqual(m["score_top3"], 1.0)
        self.assertAlmostEqual(m["rang_moyen"], 1.0)

    def test_top3_partiel(self) -> None:
        requetes = [self._req(1, "Bon"), self._req(2, "Manquant")]
        resultats = [
            [{"titre": "Bon"}, {"titre": "Autre"}],
            [{"titre": "Rien"}, {"titre": "Vide"}],
        ]
        m = calculer_metriques(requetes, resultats)
        self.assertAlmostEqual(m["score_top3"], 0.5)
        self.assertAlmostEqual(m["rang_moyen"], (1 + RANG_ECHEC) / 2)

    def test_sans_resultats(self) -> None:
        requetes = [self._req(1, "Titre")]
        resultats: list[list[dict]] = [[]]
        m = calculer_metriques(requetes, resultats)
        self.assertAlmostEqual(m["score_top3"], 0.0)
        self.assertEqual(m["rang_moyen"], float(RANG_ECHEC))

    def test_rang_4_non_top3(self) -> None:
        """Un résultat en position 4 ne compte pas comme top 3."""
        req = [self._req(1, "Cible")]
        res = [[{"titre": f"X{i}"} for i in range(3)] + [{"titre": "Cible"}]]
        m = calculer_metriques(req, res)
        self.assertAlmostEqual(m["score_top3"], 0.0)
        self.assertEqual(m["detail"][0]["rang"], 4)

    def test_comparaison_insensible_accents(self) -> None:
        req = [self._req(1, "Fête nationale")]
        res = [[{"titre": "fete nationale et défilé"}]]
        m = calculer_metriques(req, res)
        self.assertAlmostEqual(m["score_top3"], 1.0)

    def test_liste_vide(self) -> None:
        m = calculer_metriques([], [])
        self.assertEqual(m["score_top3"], 0.0)


# ---------------------------------------------------------------------------
# Point d'entrée
# ---------------------------------------------------------------------------

def _analyser_arguments() -> argparse.Namespace:
    analyseur = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    analyseur.add_argument(
        "--url",
        default="http://localhost:8000",
        help="URL de base de l'API Eterna (défaut : http://localhost:8000)",
        metavar="URL",
    )
    analyseur.add_argument(
        "--test",
        action="store_true",
        help="Lance les tests unitaires internes (sans réseau) puis quitte",
    )
    return analyseur.parse_args()


def main() -> int:
    args = _analyser_arguments()

    if args.test:
        # Lance uniquement les tests unitaires, sans toucher au réseau
        loader = unittest.TestLoader()
        suite = loader.loadTestsFromTestCase(TestCalculMetriques)
        runner = unittest.TextTestRunner(verbosity=2)
        resultat = runner.run(suite)
        return 0 if resultat.wasSuccessful() else 1

    # Chargement des requêtes
    if not FICHIER_REQUETES.exists():
        print(f"Erreur : fichier introuvable : {FICHIER_REQUETES}", file=sys.stderr)
        return 1
    requetes: list[dict] = json.loads(FICHIER_REQUETES.read_text(encoding="utf-8"))
    if not requetes:
        print("Erreur : le fichier de requêtes est vide.", file=sys.stderr)
        return 1

    # Vérification que le serveur répond
    import urllib.error
    import urllib.request

    url_sante = args.url.rstrip("/") + "/health"
    try:
        urllib.request.urlopen(url_sante, timeout=5)
    except urllib.error.URLError as exc:
        print(
            f"\n⚠  Le serveur est inaccessible ({args.url}) : {exc}\n"
            "   Lancez le backend avec `docker compose up -d backend` puis relancez ce script.\n"
            "   Les résultats seront écrits dans docs/mesures.md une fois la mesure effectuée.",
            file=sys.stderr,
        )
        return 2
    except Exception:
        # Peut-être que /health n'existe pas mais l'API tourne — on continue
        pass

    # Mesure
    metriques = mesurer(args.url, requetes)
    afficher(metriques, args.url)
    return 0


if __name__ == "__main__":
    sys.exit(main())
