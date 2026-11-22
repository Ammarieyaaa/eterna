"""Mesure 5 (M-05) : titres et descriptions de l'IA gardés par l'archiveur.

Lit l'export de `scripts/mesure_titres.sql` (séquences publiées) et classe chaque texte :
- gardé : identique, aux espaces près ;
- retouché : au plus 30 % de caractères changés (distance de Levenshtein) ;
- réécrit : davantage.

Seules comptent les séquences dont la proposition vient du modèle. Celles préparées avant
la conservation des propositions, et les titres construits sans IA (séquence sans parole),
sont comptées à part, jamais comme « gardées ».

`--audit` (facultatif) croise ces décisions avec un contrôle du fond, séquence par
séquence : un texte gardé n'est pas forcément juste.

Lancement : voir docs/mesures/sous-titres-et-titres.md.
"""

from __future__ import annotations

import argparse
import csv
import sys
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path

SEUIL_RETOUCHE = 0.3
CATEGORIES = ("gardé", "retouché", "réécrit")
VERDICTS = ("erreur claire", "douteux", "sans erreur relevée")


def distance(a: str, b: str) -> int:
    """Distance de Levenshtein : insertions, suppressions, substitutions."""
    precedente = list(range(len(b) + 1))
    for i, ca in enumerate(a, start=1):
        courante = [i]
        for j, cb in enumerate(b, start=1):
            courante.append(
                min(precedente[j] + 1, courante[-1] + 1, precedente[j - 1] + (ca != cb))
            )
        precedente = courante
    return precedente[-1]


def classer(propose: str, valide: str) -> str:
    a, b = " ".join(propose.split()), " ".join(valide.split())
    if a == b:
        return "gardé"
    part = distance(a, b) / max(len(a), len(b))
    return "retouché" if part <= SEUIL_RETOUCHE else "réécrit"


def rapport(lignes: list[dict[str, str]], date: str) -> str:
    mesurees = [r for r in lignes if r["par_ia"] == "true"]
    sans_ia = sum(r["par_ia"] == "false" for r in lignes)
    inconnues = len(lignes) - len(mesurees) - sans_ia
    texte = [
        f"Mesure du {date}, {len(mesurees)} séquences publiées avec une proposition de l'IA.",
        (
            f"À part : {sans_ia} sans parole (titre construit sans IA), "
            f"{inconnues} sans proposition conservée."
        ),
    ]
    if not mesurees:
        return "\n".join([*texte, "", "À mesurer : aucune proposition à comparer."])
    titres = Counter(classer(r["titre_propose"], r["titre_valide"]) for r in mesurees)
    descriptions = Counter(
        classer(r["description_proposee"], r["description_validee"]) for r in mesurees
    )

    def part(n: int) -> str:
        return f"{n} / {len(mesurees)} ({round(100 * n / len(mesurees))} %)"

    texte += [
        "",
        "| Décision de l'archiveur | Titres | Descriptions |",
        "|---|---|---|",
    ]
    for c in CATEGORIES:
        texte.append(f"| {c} | {part(titres[c])} | {part(descriptions[c])} |")
    return "\n".join(texte)


def rapport_audit(lignes: list[dict[str, str]], audit: list[dict[str, str]]) -> str:
    """Ce que valent les textes gardés tels quels, d'après le contrôle du fond."""
    verdicts = {a["sequence_id"]: a["verdict"] for a in audit}
    gardes = [
        r["sequence_id"]
        for r in lignes
        if r["par_ia"] == "true"
        and classer(r["titre_propose"], r["titre_valide"]) == "gardé"
        and classer(r["description_proposee"], r["description_validee"]) == "gardé"
    ]
    inconnus = [i for i in gardes if verdicts.get(i) not in VERDICTS]
    if inconnus:
        raise SystemExit("Audit incomplet : " + ", ".join(inconnus))
    if not gardes:
        return "Aucun texte gardé tel quel à contrôler."
    compte = Counter(verdicts[i] for i in gardes)
    texte = [
        f"Contrôle du fond des {len(gardes)} fiches gardées telles quelles :",
        "",
        "| Verdict du contrôle | Fiches |",
        "|---|---|",
    ]
    for v in VERDICTS:
        texte.append(
            f"| {v} | {compte[v]} / {len(gardes)} ({round(100 * compte[v] / len(gardes))} %) |"
        )
    return "\n".join(texte)


def main(argv: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="M-05 : titres de l'IA gardés.")
    p.add_argument(
        "--export", type=Path, required=True, help="CSV de mesure_titres.sql"
    )
    p.add_argument("--audit", type=Path, help="CSV du contrôle du fond")
    args = p.parse_args(argv)
    with args.export.open(encoding="utf-8", newline="") as f:
        lignes = list(csv.DictReader(f))
    print(rapport(lignes, datetime.now(UTC).strftime("%Y-%m-%d")))
    if args.audit:
        with args.audit.open(encoding="utf-8", newline="") as f:
            audit = list(csv.DictReader(f))
        print("\n" + rapport_audit(lignes, audit))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
