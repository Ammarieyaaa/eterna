"""Construit le glossaire de la fiche culturelle (P-15) : phrases de Wikipédia figées.

Lit `scripts/glossaire_culturel_sujets.tsv` (article, formes sous lesquelles il est cité,
fautes de transcription comprises) et écrit `worker/pipelines/glossaire_culturel.json` :
la première phrase de chaque article, recopiée telle quelle, avec sa révision (licence
CC BY-SA 4.0). À lancer à la main quand la liste change, puis relire le fichier produit.
Aucune donnée d'archive ne part : seulement les titres de cette liste publique.

    python scripts/construire_glossaire_culturel.py
"""

from __future__ import annotations

import csv
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
SUJETS = RACINE / "scripts" / "glossaire_culturel_sujets.tsv"
SORTIE = RACINE / "worker" / "pipelines" / "glossaire_culturel.json"
URL = "https://fr.wikipedia.org/w/api.php"
AGENT = "EternaPrototype/0.1 (archives audiovisuelles ; glossaire culturel)"
PHRASE_MIN = 40
# Abréviations qui ne finissent pas une phrase.
ABREVIATION = re.compile(r"(?:\b[A-ZÉ]|\bapr|\bav|\bJ\.-C|\bv|\bca|\bSt|\betc)\.$")


def premiere_phrase(extrait: str) -> str:
    """Première phrase complète, hors parenthèses, jamais réécrite."""
    paragraphe = extrait.strip().split("\n")[0]
    profondeur = 0
    for i, c in enumerate(paragraphe):
        if c in "([":
            profondeur += 1
        elif c in ")]":
            profondeur = max(0, profondeur - 1)
        elif c == "." and profondeur == 0 and i + 1 >= PHRASE_MIN:
            suivi = paragraphe[i + 1 : i + 2]
            if (not suivi or suivi.isspace()) and not ABREVIATION.search(
                paragraphe[: i + 1]
            ):
                return paragraphe[: i + 1]
    return ""


def pages(titres: list[str]) -> dict[str, dict]:
    """Pages par titre demandé (20 au plus, limite des extraits), redirections suivies."""
    parametres = urllib.parse.urlencode(
        {
            "action": "query",
            "format": "json",
            "formatversion": "2",
            "titles": "|".join(titres),
            "redirects": "1",
            "prop": "extracts|info|pageprops",
            "ppprop": "disambiguation",
            "exlimit": "max",
            "exintro": "1",
            "explaintext": "1",
        }
    )
    demande = urllib.request.Request(
        f"{URL}?{parametres}", headers={"User-Agent": AGENT}
    )
    for essai in range(5):
        try:
            with urllib.request.urlopen(demande, timeout=20) as reponse:
                requete = json.load(reponse)["query"]
            break
        except urllib.error.HTTPError as erreur:
            if erreur.code != 429 or essai == 4:
                raise
            # Wikipédia demande d'attendre : on respecte son délai.
            attente = erreur.headers.get("Retry-After") or ""
            time.sleep(int(attente) if attente.isdigit() else 20 * (essai + 1))
    renvois = {r["from"]: r for r in requete.get("normalized", [])}
    renvois |= {r["from"]: r for r in requete.get("redirects", [])}
    par_titre = {p["title"]: p for p in requete["pages"]}
    trouvees = {}
    for demande_titre in titres:
        titre = demande_titre
        for _ in range(4):
            renvoi = renvois.get(titre)
            if renvoi is None:
                break
            if (
                "tofragment" in renvoi
            ):  # renvoi vers une section : l'intro parle d'autre chose
                titre = ""
                break
            titre = renvoi["to"]
        if titre in par_titre:
            trouvees[demande_titre] = par_titre[titre]
    return trouvees


def article(page: dict | None) -> dict | None:
    if not page or page.get("missing") or "disambiguation" in page.get("pageprops", {}):
        return None
    phrase = premiere_phrase(page.get("extract", ""))
    if not phrase:
        return None
    return {
        "titre": page["title"],
        "phrase": phrase,
        "url": f"https://fr.wikipedia.org/w/index.php?oldid={page['lastrevid']}",
    }


def main() -> int:
    sujets = []
    with SUJETS.open(encoding="utf-8", newline="") as f:
        lignes = list(csv.reader(f, delimiter="\t"))
    for debut in range(0, len(lignes), 20):
        lot = lignes[debut : debut + 20]
        trouvees = pages([titre for titre, _ in lot])
        for titre, formes in lot:
            trouve = article(trouvees.get(titre))
            if trouve is None:
                print(
                    f"écarté (absent, homonymie ou sans phrase) : {titre}",
                    file=sys.stderr,
                )
            else:
                sujets.append(trouve | {"formes": formes.split("|")})
        time.sleep(3)
    glossaire = {
        "source": "Wikipédia en français",
        "licence": "CC BY-SA 4.0",
        "releve_le": datetime.now(UTC).strftime("%Y-%m-%d"),
        "sujets": sujets,
    }
    texte = json.dumps(glossaire, ensure_ascii=False, indent=2) + "\n"
    SORTIE.write_text(texte, encoding="utf-8")
    print(f"{len(sujets)} sujets écrits dans {SORTIE.relative_to(RACINE)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
