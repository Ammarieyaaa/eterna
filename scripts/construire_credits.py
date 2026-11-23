"""Construit les listes d'attribution de la page « Crédits et licences » (`/credits`).

Sources : le glossaire de la fiche culturelle (CC BY-SA : chaque article est crédité) et
`docs/credits-photos-accueil.md`. À relancer quand l'un des deux change ; un test vérifie
que la page est à jour.

    python3 scripts/construire_credits.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
GLOSSAIRE = RACINE / "worker" / "pipelines" / "glossaire_culturel.json"
PHOTOS = RACINE / "docs" / "credits-photos-accueil.md"
SORTIE = RACINE / "frontend" / "src" / "lib" / "credits.genere.json"


def photos() -> list[dict[str, str]]:
    resultat = []
    for ligne in PHOTOS.read_text(encoding="utf-8").splitlines():
        if not ligne.startswith("| `"):
            continue
        fichier, auteur, _licence, page = [
            c.strip() for c in ligne.strip("|").split("|")
        ]
        auteur = re.sub(r"(Unknown author\s*)+", "Auteur inconnu. ", auteur).strip()
        resultat.append(
            {
                "fichier": fichier.strip("`"),
                "auteur": auteur.rstrip("."),
                "url": page,
            }
        )
    return resultat


def construire() -> str:
    glossaire = json.loads(GLOSSAIRE.read_text(encoding="utf-8"))
    donnees = {
        "releve_le": glossaire["releve_le"],
        "articles": [
            {"titre": s["titre"], "url": s["url"]} for s in glossaire["sujets"]
        ],
        "photos": photos(),
    }
    return json.dumps(donnees, ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    SORTIE.write_text(construire(), encoding="utf-8")
    print(f"Écrit : {SORTIE.relative_to(RACINE)}")
