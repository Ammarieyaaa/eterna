"""Écriture arabe pour ReportLab, qui ne sait ni lier les lettres ni écrire de droite à gauche.

Sans dépendance : les formes liées viennent des tables Unicode de Python. Suffit pour des
titres et des citations courtes, ce n'est pas l'algorithme bidirectionnel complet. Les
voyelles brèves sont retirées à l'affichage (elles se superposeraient aux lettres) ; une
lettre sans forme liée dans Unicode, comme ڨ, s'affiche isolée.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable
from functools import lru_cache

INVISIBLES = re.compile(r"[ً-ٰٟ​-‏‪-‮⁦-⁩]")
# Les mots latins et les nombres gardent leur sens de lecture dans une ligne arabe.
GAUCHE_A_DROITE = r"[A-Za-zÀ-ÿ0-9٠-٩]"
UNITES = re.compile(
    rf"{GAUCHE_A_DROITE}(?:[A-Za-zÀ-ÿ0-9٠-٩ .,:/'’-]*{GAUCHE_A_DROITE})?|.",
    re.DOTALL,
)
MIROIR = str.maketrans("()[]{}«»<>", ")(][}{»«><")


@lru_cache(maxsize=1)
def _formes() -> dict[str, dict[str, str]]:
    table: dict[str, dict[str, str]] = {}
    for code in (*range(0xFB50, 0xFE00), *range(0xFE70, 0xFEFD)):
        genre, *lettres = unicodedata.decomposition(chr(code)).split() or [""]
        base = "".join(chr(int(lettre, 16)) for lettre in lettres)
        # Une lettre, ou la seule ligature obligatoire : lam suivi d'alef.
        if len(base) == 1 or base in ("لا", "لأ", "لإ", "لآ"):
            table.setdefault(base, {})[genre] = chr(code)
    table["ـ"] = dict.fromkeys(("<initial>", "<medial>", "<final>", "<isolated>"), "ـ")
    return table


def lier(texte: str) -> str:
    """Remplace chaque lettre par sa forme selon ses voisines, en ordre logique."""
    table = _formes()
    texte = INVISIBLES.sub("", unicodedata.normalize("NFC", texte))
    texte = texte.replace("\u0671", "ا")  # alef wasla : absent de DejaVu
    lettres = re.findall(r"ل[اأإآ]|.", texte, re.DOTALL)
    rendu = []
    for i, lettre in enumerate(lettres):
        formes = table.get(lettre, {})
        avant = table.get(lettres[i - 1], {}) if i else {}
        apres = table.get(lettres[i + 1], {}) if i + 1 < len(lettres) else {}
        liee_avant = "<initial>" in avant and "<final>" in formes
        liee_apres = "<initial>" in formes and "<final>" in apres
        if liee_avant and liee_apres:
            genre = "<medial>"
        elif liee_avant:
            genre = "<final>"
        elif liee_apres:
            genre = "<initial>"
        else:
            genre = "<isolated>"
        rendu.append(formes.get(genre, lettre))
    return "".join(rendu)


def lignes_visuelles(
    texte: str, largeur: float, mesurer: Callable[[str], float]
) -> list[str]:
    """Coupe en ordre de lecture, puis met chaque ligne dans l'ordre d'affichage."""
    lignes: list[str] = []
    for mot in lier(texte).split():
        if lignes and mesurer(f"{lignes[-1]} {mot}") <= largeur:
            lignes[-1] += f" {mot}"
        else:
            lignes.append(mot)
    return [_retourner(ligne) for ligne in lignes]


def _retourner(ligne: str) -> str:
    unites = UNITES.findall(ligne)
    return "".join(u.translate(MIROIR) for u in reversed(unites))
