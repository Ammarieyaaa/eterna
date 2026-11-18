"""Mesure 2 (M-02) : qualité de la recherche (bonne séquence dans le top 3).

Lit les 20 requêtes de docs/mesures/requetes.json, interroge `GET /recherche` de l'API
lancée (aucun autre service), et calcule :
- la part des requêtes dont une séquence attendue est dans les 3 premiers résultats ;
- la part dans le premier résultat ;
- le rang moyen de la bonne séquence (quand elle est dans la première page) ;
- la liste honnête des requêtes ratées, avec ce que la recherche a renvoyé.

Les requêtes sont écrites et commitées AVANT la mesure : le script refuse de calculer
tant qu'il manque une requête ou une réponse attendue, et il imprime l'empreinte
SHA-256 du fichier, à recopier avec les résultats (on peut la comparer au commit).

Seules les séquences validées par leur archiveur sont cherchables (règle 1) : la mesure
porte donc sur les archives de démo traitées et signées à l'avance.

Exemple :
    python scripts/mesure_recherche.py --url http://localhost:8000
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

REQUETES = Path(__file__).resolve().parents[1] / "docs" / "mesures" / "requetes.json"
NOMBRE_REQUETES = 20
TOP = 3
A_COMPLETER = "à compléter"
# /recherche accepte 30 requêtes par minute : on reste en dessous.
PAUSE_S = 2.1


@dataclass(frozen=True)
class Requete:
    id: str
    texte: str
    attendues: list[dict]


@dataclass
class Issue:
    requete: Requete
    rang: int | None  # 1 = premier résultat ; None = absente de la première page
    renvoyes: list[str]  # titres des premiers résultats, pour expliquer un échec


def _simple(texte: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", texte).casefold().split())


def lire_requetes(chemin: Path = REQUETES) -> tuple[list[Requete], str]:
    """Requêtes et empreinte du fichier ; s'arrête si le fichier n'est pas complet."""
    brut = chemin.read_bytes()
    donnees = json.loads(brut)
    requetes = [
        Requete(r.get("id", ""), r.get("texte", ""), r.get("attendues", []))
        for r in donnees.get("requetes", [])
    ]
    problemes = []
    if not donnees.get("ecrites_le") or A_COMPLETER in str(donnees.get("ecrites_le")):
        problemes.append(
            "date « ecrites_le » à remplir (jour où les requêtes ont été écrites)"
        )
    if len(requetes) != NOMBRE_REQUETES:
        problemes.append(f"{len(requetes)} requêtes au lieu de {NOMBRE_REQUETES}")
    for r in requetes:
        if not r.texte.strip() or A_COMPLETER in r.texte:
            problemes.append(f"{r.id or '?'} : texte de la requête à écrire")
        if not r.attendues or any(
            not (a.get("id") or a.get("titre"))
            or A_COMPLETER in json.dumps(a, ensure_ascii=False)
            for a in r.attendues
        ):
            problemes.append(
                f"{r.id or '?'} : séquence attendue à compléter (id ou titre)"
            )
    ids = [r.id for r in requetes]
    if len(set(ids)) != len(ids):
        problemes.append("identifiants de requêtes en double")
    if problemes:
        raise SystemExit(
            "Le fichier des requêtes n'est pas prêt, la mesure n'est pas lancée :\n- "
            + "\n- ".join(problemes)
        )
    return requetes, hashlib.sha256(brut).hexdigest()


def correspond(resultat: dict, attendues: list[dict]) -> bool:
    """Un résultat est bon s'il a l'id d'une séquence attendue, ou son titre exact."""
    for a in attendues:
        if a.get("id") and resultat.get("id") == a["id"]:
            return True
        if a.get("titre") and _simple(resultat.get("titre") or "") == _simple(
            a["titre"]
        ):
            return True
    return False


def rang(resultats: list[dict], attendues: list[dict]) -> int | None:
    for i, resultat in enumerate(resultats, start=1):
        if correspond(resultat, attendues):
            return i
    return None


def chercher(url: str, texte: str) -> list[dict]:
    adresse = f"{url.rstrip('/')}/recherche?{urllib.parse.urlencode({'q': texte})}"
    try:
        with urllib.request.urlopen(adresse, timeout=60) as reponse:
            return json.load(reponse)["resultats"]
    except urllib.error.URLError as erreur:
        raise SystemExit(f"L'API ne répond pas ({adresse}) : {erreur}") from erreur


def mesurer(url: str, requetes: list[Requete], pause_s: float = PAUSE_S) -> list[Issue]:
    issues = []
    for i, r in enumerate(requetes):
        if i and pause_s:
            time.sleep(pause_s)
        resultats = chercher(url, r.texte)
        issues.append(
            Issue(
                r,
                rang(resultats, r.attendues),
                [x.get("titre") or "?" for x in resultats[:TOP]],
            )
        )
    return issues


def scores(issues: list[Issue]) -> dict[str, float | int | None]:
    trouves = [i.rang for i in issues if i.rang is not None]
    return {
        "requetes": len(issues),
        "top1": sum(1 for x in trouves if x == 1),
        "top3": sum(1 for x in trouves if x <= TOP),
        "dans_la_page": len(trouves),
        "rang_moyen": sum(trouves) / len(trouves) if trouves else None,
    }


def rapport(issues: list[Issue], empreinte: str, date: str) -> str:
    s = scores(issues)
    n = s["requetes"]

    def part(k: str) -> str:
        return f"{s[k]} / {n} ({round(100 * s[k] / n)} %)"

    rang_moyen = (
        f"{s['rang_moyen']:.1f}".replace(".", ",")
        if s["rang_moyen"]
        else "aucune trouvée"
    )
    lignes = [
        (
            f"Mesure du {date}, {n} requêtes de `docs/mesures/requetes.json` "
            f"(SHA-256 `{empreinte[:12]}…`)."
        ),
        "",
        "| Indicateur | Résultat |",
        "|---|---|",
        f"| Bonne séquence dans le top {TOP} | **{part('top3')}** |",
        f"| Bonne séquence en premier | {part('top1')} |",
        f"| Rang moyen de la bonne séquence (quand elle est trouvée) | {rang_moyen} |",
        f"| Bonne séquence absente de la première page | {n - s['dans_la_page']} / {n} |",
    ]
    ratees = [i for i in issues if i.rang is None or i.rang > TOP]
    lignes += ["", f"Requêtes ratées (hors du top {TOP}) : {len(ratees)}."]
    if ratees:
        lignes += [
            "",
            "| Requête | Rang de la bonne séquence | Top 3 renvoyé | Pourquoi (à écrire après analyse) |",
            "|---|---|---|---|",
        ]
        for i in ratees:
            lignes.append(
                f"| {i.requete.id} « {i.requete.texte} » | {i.rang or 'absente'} | "
                f"{' ; '.join(i.renvoyes) or 'aucun résultat'} | à analyser |"
            )
    return "\n".join(lignes)


def main(argv: list[str] | None = None) -> int:
    # Console Windows : accents, guillemets et « CO₂ » s'affichent sans erreur.
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(
        description="M-02 : part des requêtes dont la bonne séquence est dans le top 3."
    )
    p.add_argument(
        "--url", required=True, help="adresse de l'API, ex. http://localhost:8000"
    )
    p.add_argument(
        "--requetes", type=Path, default=REQUETES, help="fichier des requêtes (JSON)"
    )
    args = p.parse_args(argv)

    requetes, empreinte = lire_requetes(args.requetes)
    print(
        f"{len(requetes)} requêtes, environ {round(len(requetes) * PAUSE_S)} s…",
        file=sys.stderr,
    )
    issues = mesurer(args.url, requetes)
    print(rapport(issues, empreinte, datetime.now(UTC).strftime("%Y-%m-%d")))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
