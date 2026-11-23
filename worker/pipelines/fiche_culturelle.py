"""Fiche culturelle (P-15) : repères de Wikipédia sur les sujets cités dans la séquence.

Aucune rédaction, aucun modèle de langue. Un petit modèle produisait des contresens qui
passaient la vérification mot à mot : on ne lui demande plus rien.

- Le glossaire (`glossaire_culturel.json`, relu par l'équipe avant fusion) donne, pour
  chaque sujet, une phrase de Wikipédia recopiée, sa révision, et les formes sous
  lesquelles il est cité (fautes de transcription comprises).
- Règle 5 : le repérage est local, sans réseau. Rien ne sort, pas même des mots-clés.
- Règle 7 : rien n'est inventé. Chaque repère donne sa source et le passage, minuté, où
  le sujet est cité. Aucun sujet reconnu : la fiche est « vide ».
- Règle 6 : la transcription peut se tromper, et le repérage avec elle : la fiche reste
  marquée « non relue par l'archiveur ».
"""

from __future__ import annotations

import json
import re
import unicodedata
import uuid
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.models import FicheCulturelle, Segment, Sequence
from app.models.base import maintenant_utc
from app.services import journal
from sqlalchemy import select
from sqlalchemy.orm import Session

REPERES_MAX = 4
# En arabe, l'article et quelques particules s'écrivent collés au mot qu'ils précèdent.
ARTICLES_COLLES = ("ال", "وال", "بال", "فال", "لل", "ولل", "عال", "مال", "هال")
CHEMIN_GLOSSAIRE = Path(__file__).with_name("glossaire_culturel.json")
AUCUN_REPERE = (
    "Pas assez de sources pour expliquer cette séquence : "
    "aucun sujet du glossaire n'y est cité."
)


@dataclass(frozen=True)
class Passage:
    debut_s: float  # depuis le début de la séquence
    texte: str


def mots(texte: str) -> list[str]:
    """Mots sans accents ni voyelles arabes ; ى et ي sont confondus, ة et ه non."""
    decompose = unicodedata.normalize("NFKD", texte.casefold())
    sans_accents = "".join(c for c in decompose if not unicodedata.combining(c))
    return re.findall(r"\w+", sans_accents.replace("ى", "ي").replace("ـ", ""))


def variantes(forme: list[str]) -> list[list[str]]:
    """La forme, et en arabe la même avec article ou particule collés au premier mot.

    Une forme donnée avec son article ne vaut jamais sans lui. Ni « ب » ni « ل » seuls :
    trop de mots commencent par ces lettres.
    """
    premier, *reste = forme
    if not "\u0621" <= premier[0] <= "\u064a":
        return [forme]
    radical = premier.removeprefix("ال")
    debuts = [premier, "و" + premier, *(p + radical for p in ARTICLES_COLLES)]
    return [[debut, *reste] for debut in dict.fromkeys(debuts)]


@lru_cache(maxsize=1)
def charger_glossaire() -> dict:
    return json.loads(CHEMIN_GLOSSAIRE.read_text(encoding="utf-8"))


def reperer(passages: list[Passage], glossaire: dict) -> tuple[list[dict], list[dict]]:
    """(repères, sources), dans l'ordre où les sujets sont cités.

    Une forme est reconnue en mots entiers et consécutifs, même à cheval sur deux
    passages de la transcription.
    """
    suite: list[str] = []
    origine: list[int] = []  # indice du passage de chaque mot
    for i, passage in enumerate(passages):
        for mot in mots(passage.texte):
            suite.append(mot)
            origine.append(i)

    trouves: list[tuple[int, int, dict]] = []
    for sujet in glossaire["sujets"]:
        formes = [v for f in map(mots, sujet["formes"]) if f for v in variantes(f)]
        positions = [
            (debut, debut + len(forme))
            for forme in formes
            for debut in range(len(suite) - len(forme) + 1)
            if suite[debut : debut + len(forme)] == forme
        ]
        if positions:
            debut, fin = min(positions)
            trouves.append((debut, fin, sujet))
    trouves.sort(key=lambda t: t[0])

    reperes: list[dict] = []
    sources: list[dict] = []
    for debut, fin, sujet in trouves[:REPERES_MAX]:
        cites = passages[origine[debut] : origine[fin - 1] + 1]
        identifiant = f"W{len(sources) + 1}"
        reperes.append(
            {
                "texte": sujet["phrase"],
                "source": identifiant,
                "citation": " ".join(p.texte.strip() for p in cites),
                "debut_s": cites[0].debut_s,
            }
        )
        sources.append(
            {
                "id": identifiant,
                "type": "wikipedia",
                "titre": sujet["titre"],
                "url": sujet["url"],
                "licence": glossaire["licence"],
            }
        )
    return reperes, sources


def passages_de(db: Session, sequence: Sequence) -> list[Passage]:
    segments = db.scalars(
        select(Segment)
        .where(Segment.sequence_id == sequence.id)
        .order_by(Segment.debut_s)
    )
    return [
        Passage(round(max(0.0, s.debut_s - sequence.debut_s), 2), s.texte)
        for s in segments
    ]


def preparer(
    db: Session, fiche_id: uuid.UUID, glossaire: dict | None = None
) -> str | None:
    """Prépare la fiche et renvoie son statut. Rien n'est validé ici (`db.commit()` par
    l'appelant). Une fiche retirée ou déjà traitée n'est pas touchée."""
    fiche = db.get(FicheCulturelle, fiche_id)
    if fiche is None or fiche.statut != "en_cours":
        return None
    sequence = db.get(Sequence, fiche.sequence_id)
    glossaire = glossaire or charger_glossaire()

    reperes, sources = reperer(passages_de(db, sequence), glossaire)
    fiche.affirmations, fiche.sources = reperes, sources
    fiche.modele = f"glossaire culturel du {glossaire['releve_le']}"
    fiche.prete_le = maintenant_utc()
    fiche.statut = "prete" if reperes else "vide"
    fiche.remarque = None if reperes else AUCUN_REPERE
    db.flush()
    journal.ecrire(
        db,
        acteur="systeme",
        action="fiche_culturelle.preparee",
        objet=sequence,
        details={
            "fiche_id": str(fiche.id),
            "statut": fiche.statut,
            "reperes": [s["titre"] for s in sources],
            "methode": fiche.modele,
            "relue": False,
        },
    )
    return fiche.statut
