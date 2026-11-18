"""Modèles d'IA simulés pour le test de bout en bout (CI-05, `MODELES_SIMULES=true`).

Le parcours de démo doit tenir en quelques minutes en CI : on n'y charge ni Whisper ni
E5. Les sorties sont déterministes et marquées comme simulées par leur contenu. Elles
n'ont aucune valeur : ni transcription d'une vraie voix, ni vraie traduction.

Partagé par l'API (vecteur d'une recherche) et le worker (transcription, indexation) :
les deux doivent produire des vecteurs comparables, sinon la recherche ne trouve rien.
"""

from __future__ import annotations

import hashlib
import math
import re
import unicodedata

from app.models.sequences import DIMENSION_VECTEUR

# Phrases de la « transcription » simulée : le test de bout en bout cherche « marché ».
PHRASES = (
    "Le marché de la médina ouvre très tôt le matin.",
    "Les marchands installent leurs étals d'épices et de tissus.",
    "Un vieil homme raconte le marché de son enfance.",
    "Les enfants courent entre les étals avec du pain chaud.",
    "La musique d'un mariage résonne au bout de la ruelle.",
    "Le soir, le marché se vide et la médina retrouve le silence.",
)
DUREE_PHRASE_S = 4.0
PAUSE_S = 1.0
# Un mot plus court que cela ne compte pas dans le vecteur (articles, « de », « le »…).
LONGUEUR_MIN_MOT = 4


def _sans_accents(texte: str) -> str:
    decompose = unicodedata.normalize("NFD", texte.lower())
    return "".join(c for c in decompose if unicodedata.category(c) != "Mn")


def mots(texte: str) -> list[str]:
    return [
        m
        for m in re.findall(r"[a-z0-9]+", _sans_accents(texte))
        if len(m) >= LONGUEUR_MIN_MOT
    ]


def vecteur_simule(texte: str) -> list[float]:
    """Sac de mots haché sur 768 dimensions, de norme 1 : deux textes qui partagent des
    mots (sans tenir compte des accents ni de la casse) sont proches, comme avec E5."""
    v = [0.0] * DIMENSION_VECTEUR
    for mot in mots(texte):
        racine = mot[:5]  # « marché », « marchés », « marchands » se rejoignent
        i = int.from_bytes(hashlib.sha256(racine.encode()).digest()[:4], "big")
        v[i % DIMENSION_VECTEUR] += 1.0
    v[-1] += 0.05  # jamais nul, même pour un texte sans mot
    norme = math.sqrt(sum(x * x for x in v))
    return [x / norme for x in v]


def segments_simules(duree_s: float) -> list[tuple[float, float, str]]:
    """(début, fin, texte) : une phrase toutes les 5 s, tant qu'il reste de la durée."""
    segments: list[tuple[float, float, str]] = []
    debut, i = 0.5, 0
    while debut + DUREE_PHRASE_S <= duree_s:
        segments.append((debut, debut + DUREE_PHRASE_S, PHRASES[i % len(PHRASES)]))
        debut += DUREE_PHRASE_S + PAUSE_S
        i += 1
    if not segments and duree_s > 0:
        segments.append((0.0, duree_s, PHRASES[0]))
    return segments
