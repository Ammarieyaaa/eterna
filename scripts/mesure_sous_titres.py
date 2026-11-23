"""Mesure 4 (M-04) : qualité des sous-titres traduits en français (chrF).

Compare les traductions du pipeline (M2M-100, réglages de worker/pipelines/sous_titres.py)
à une traduction humaine, avec le chrF de sacrebleu (0 à 100, plus haut = plus proche).

La référence est un fichier TSV en UTF-8, hors du dépôt, avec l'en-tête :
    langue<TAB>source<TAB>reference<TAB>traducteur<TAB>relecteur
`langue` est un code d'Eterna (derja, ar, en…). La relecture est faite par une autre
personne que la traduction : le script refuse de calculer sinon. Il n'invente rien et ne
corrige rien ; tout tourne en local (règle 5).

Lancement : voir docs/mesures/sous-titres-et-titres.md.
"""

from __future__ import annotations

import argparse
import csv
import sys
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
CIBLE = "fr"
COLONNES = ("langue", "source", "reference", "traducteur", "relecteur")
PHRASES_MIN = 20

Traduire = Callable[[list[str], str], list[str]]  # (phrases, langue) → français
Noter = Callable[[list[str], list[str]], float]  # (produit, référence) → chrF


@dataclass(frozen=True)
class Phrase:
    langue: str
    source: str
    reference: str


def lire_reference(chemin: Path) -> list[Phrase]:
    chemin = chemin.resolve()
    if chemin.is_relative_to(RACINE) and (RACINE / ".git").exists():
        raise SystemExit(
            "La référence vient des archives : rangez-la hors du dépôt "
            "(par exemple dans ~/eterna-mesures/sous-titres)."
        )
    with chemin.open(encoding="utf-8-sig", newline="") as f:
        lignes = list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))
    problemes = []
    phrases = []
    for numero, ligne in enumerate(lignes, start=2):
        valeurs = {c: (ligne.get(c) or "").strip() for c in COLONNES}
        if not all(valeurs.values()):
            problemes.append(f"ligne {numero} : colonne vide ou absente")
        elif valeurs["traducteur"].casefold() == valeurs["relecteur"].casefold():
            problemes.append(f"ligne {numero} : relue par la personne qui a traduit")
        elif valeurs["langue"].casefold() == CIBLE:
            problemes.append(f"ligne {numero} : déjà en français, rien à traduire")
        else:
            phrases.append(
                Phrase(
                    valeurs["langue"].casefold(),
                    valeurs["source"],
                    valeurs["reference"],
                )
            )
    if len(lignes) < PHRASES_MIN:
        problemes.append(f"{len(lignes)} phrases, il en faut au moins {PHRASES_MIN}")
    if problemes:
        raise SystemExit(
            "La référence n'est pas prête, la mesure n'est pas lancée :\n- "
            + "\n- ".join(problemes)
        )
    return phrases


def traduire_pipeline(textes: list[str], langue: str) -> list[str]:
    from pipelines.sous_titres import (
        SOURCES_PAR_LE_FRANCAIS,
        charger_traducteur,
        code_m2m,
        traduire_en_gardant_le_latin,
    )

    if langue in SOURCES_PAR_LE_FRANCAIS:  # comme le pipeline : mots latins gardés
        return traduire_en_gardant_le_latin(None, textes, code_m2m(langue))
    return charger_traducteur().traduire(textes, code_m2m(langue), CIBLE)


def noter_chrf(produit: list[str], reference: list[str]) -> float:
    from sacrebleu.metrics import CHRF

    return CHRF().corpus_score(produit, [reference]).score


def nombre(x: float) -> str:
    return f"{x:.1f}".replace(".", ",")


def mesurer(
    phrases: list[Phrase], traduire: Traduire, noter: Noter, date: str
) -> tuple[str, str]:
    """(tableau à publier, détail par phrase à garder hors du dépôt)."""
    groupes: dict[str, list[Phrase]] = defaultdict(list)
    for p in phrases:
        groupes[p.langue].append(p)

    lignes = [
        f"Mesure du {date}, {len(phrases)} phrases, cible français, chrF sacrebleu.",
        "",
        "| Langue source | Phrases | chrF |",
        "|---|---|---|",
    ]
    detail = ["chrF\tlangue\tsource\treference\tproduit"]
    tous: list[str] = []
    references: list[str] = []
    for langue in sorted(groupes):
        groupe = groupes[langue]
        produit = traduire([p.source for p in groupe], langue)
        attendu = [p.reference for p in groupe]
        lignes.append(
            f"| {langue} | {len(groupe)} | {nombre(noter(produit, attendu))} |"
        )
        for p, texte in zip(groupe, produit, strict=True):
            score = nombre(noter([texte], [p.reference]))
            champs = (score, langue, p.source, p.reference, " ".join(texte.split()))
            detail.append("\t".join(champs))
        tous += produit
        references += attendu
    lignes.append(
        f"| **Total** | **{len(phrases)}** | **{nombre(noter(tous, references))}** |"
    )
    return "\n".join(lignes), "\n".join(detail) + "\n"


def main(argv: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description="M-04 : chrF des sous-titres français.")
    p.add_argument("--reference", type=Path, required=True, help="TSV relu")
    p.add_argument("--detail", type=Path, help="exemples par phrase, hors du dépôt")
    args = p.parse_args(argv)

    if args.detail:
        sortie = args.detail.resolve()
        if sortie.is_relative_to(RACINE) and (RACINE / ".git").exists():
            raise SystemExit("Le détail cite les archives : écrivez-le hors du dépôt.")
    phrases = lire_reference(args.reference)
    date = datetime.now(UTC).strftime("%Y-%m-%d")
    tableau, detail = mesurer(phrases, traduire_pipeline, noter_chrf, date)
    print(tableau)
    if args.detail:
        args.detail.write_text(detail, encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
