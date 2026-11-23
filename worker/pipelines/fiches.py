"""Titres, descriptions et mots-clés proposés par un modèle de langue local (P-12).

- Règle 5 : le modèle (Qwen2.5 1,5B Instruct, Apache 2.0) tourne sur la machine, servi
  par llama.cpp (service « llm » de docker-compose, sans port public). Seule la
  transcription de la séquence lui est envoyée, et elle ne quitte pas le réseau interne.
- Règle 7 : le contexte est sourcé, jamais inventé. Le modèle n'a que la transcription ;
  le lieu et l'année viennent du formulaire de dépôt et ne sont JAMAIS modifiés ici. Une
  réponse qui contient une année absente de la transcription et du dépôt est rejetée.
- Règle 8 : seulement si l'archiveur a coché l'option ; tout reste « Proposé par l'IA »
  (badge de C6) jusqu'à sa validation. Une séquence déjà validée n'est jamais touchée.

Réponse invalide (JSON cassé, trop long, coupé, année inventée) : la séquence reste « À écrire »,
sans erreur. Modèle injoignable : l'étape se termine sans proposition, l'archiveur écrit.
"""

from __future__ import annotations

import argparse
import json
import re
import urllib.error
import urllib.request
import uuid
from collections.abc import Callable
from dataclasses import dataclass

from app.core.config import settings
from app.models import Archive, Segment, Sequence
from app.services import journal
from sqlalchemy import select
from sqlalchemy.orm import Session

TITRE_MAX = 60
DESCRIPTION_MAX = 400
MARGE_COUPE = 5  # caractères perdus en retirant espaces et guillemets en bout de texte
MOTS_CLES = 5
TRANSCRIPTION_MAX = 3000  # caractères envoyés au modèle (contexte de 4096 jetons)

SCHEMA = {
    "type": "object",
    "properties": {
        "titre": {"type": "string", "maxLength": TITRE_MAX},
        "description": {"type": "string", "maxLength": DESCRIPTION_MAX},
        "mots_cles": {
            "type": "array",
            "items": {"type": "string", "maxLength": 40},
            "minItems": 1,
            "maxItems": MOTS_CLES,
        },
    },
    "required": ["titre", "description", "mots_cles"],
    "additionalProperties": False,
}

CONSIGNE = (
    "Tu es documentaliste. On te donne la transcription d'un extrait d'archive. "
    "Écris un titre court qui dit de quoi on parle, une description qui RÉSUME "
    "l'extrait en une ou deux phrases avec tes propres mots (ne recopie pas la "
    "transcription), et cinq mots-clés. N'utilise que ce qui est dit : n'invente "
    "aucun nom, lieu, date ni événement. Réponds en français, en JSON."
)

# Un exemple (sans rapport avec les archives réelles) : un petit modèle imite mieux
# qu'il n'obéit à une liste de règles.
EXEMPLE_QUESTION = (
    "Transcription :\n« Ma mère vendait du pain au marché le samedi. On se levait à "
    "quatre heures, il faisait encore nuit, et les clients faisaient la queue. »"
)
EXEMPLE_REPONSE = json.dumps(
    {
        "titre": "Le pain du samedi au marché",
        "description": "Une femme se souvient de sa mère boulangère et des matins très "
        "tôt passés à vendre du pain au marché.",
        "mots_cles": ["marché", "pain", "mère", "travail", "souvenir"],
    },
    ensure_ascii=False,
)


class ModeleInjoignable(Exception):
    """Le service « llm » ne répond pas : rien n'est proposé, rien n'est bloqué."""


@dataclass(frozen=True)
class Fiche:
    titre: str
    description: str
    mots_cles: list[str]


Generateur = Callable[[str, str], str]  # (consigne, message) → texte JSON


def generer_llama_cpp(consigne: str, message: str) -> str:
    """Appel au serveur llama.cpp (API compatible OpenAI), JSON contraint par le schéma."""
    corps = json.dumps(
        {
            "messages": [
                {"role": "system", "content": consigne},
                {"role": "user", "content": EXEMPLE_QUESTION},
                {"role": "assistant", "content": EXEMPLE_REPONSE},
                {"role": "user", "content": message},
            ],
            "temperature": 0.2,
            "max_tokens": 300,
            "response_format": {"type": "json_object", "schema": SCHEMA},
        }
    ).encode("utf-8")
    requete = urllib.request.Request(
        f"{settings.llm_url.rstrip('/')}/v1/chat/completions",
        data=corps,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(requete, timeout=300) as reponse:
            donnees = json.load(reponse)
    except (urllib.error.URLError, TimeoutError, ConnectionError) as erreur:
        raise ModeleInjoignable(str(erreur)) from None
    return donnees["choices"][0]["message"]["content"]


def message_pour(transcription: str, lieu: str | None, annee: int | None) -> str:
    contexte = []
    if lieu:
        contexte.append(f"Lieu (donné par l'archiviste) : {lieu}.")
    if annee:
        contexte.append(f"Année (donnée par l'archiviste) : {annee}.")
    return "\n".join(
        [*contexte, "Transcription :", f"« {transcription[:TRANSCRIPTION_MAX]} »"]
    )


ANNEE = re.compile(r"\b(1[89]\d\d|20\d\d)\b")


def _mots(texte: str) -> list[str]:
    return re.findall(r"\w+", texte.lower())


def _recopie(description: str, transcription: str, seuil: float = 0.6) -> bool:
    """Vrai si la plupart des suites de 5 mots de la description sont dans la transcription."""
    d, t = _mots(description), _mots(transcription)
    if len(d) < 8:
        return False
    source = {tuple(t[i : i + 5]) for i in range(len(t) - 4)}
    suites = [tuple(d[i : i + 5]) for i in range(len(d) - 4)]
    return sum(s in source for s in suites) / len(suites) >= seuil


def _coupe(titre_brut: str, description: str) -> bool:
    """Vrai si la limite du schéma a arrêté le modèle au milieu de sa phrase.

    La grammaire JSON ferme la chaîne à la limite : le texte coupé reste du JSON valide.
    Un titre n'a pas de point final : seul un titre qui atteint la limite (espace de fin
    comprise) est coupé. Une description l'est près de la limite, sans fin de phrase.
    """
    if len(titre_brut) >= TITRE_MAX:
        return True
    fin = description.rstrip("»\"') ")
    return len(description) >= DESCRIPTION_MAX - MARGE_COUPE and not fin.endswith(
        (".", "!", "?", "…", "؟")
    )


def lire_fiche(texte: str, transcription: str, annee: int | None) -> Fiche | None:
    """Valide la réponse du modèle. None si elle est invalide, coupée, ou invente une année."""
    try:
        d = json.loads(texte)
    except (TypeError, ValueError):
        return None
    if not isinstance(d, dict):
        return None
    titre = str(d.get("titre") or "").strip().strip("«»\"' ")
    description = str(d.get("description") or "").strip()
    mots = d.get("mots_cles")
    if not titre or not description or not isinstance(mots, list):
        return None
    if len(titre) > TITRE_MAX or len(description) > DESCRIPTION_MAX:
        return None
    if _coupe(str(d.get("titre") or ""), description):
        return None
    mots_cles = list(
        dict.fromkeys(str(m).strip().lower() for m in mots if str(m).strip())
    )[:MOTS_CLES]
    if not mots_cles or any(len(m) > 40 for m in mots_cles):
        return None
    # Le modèle a recopié la consigne au lieu de répondre.
    if re.search(r"caract[èe]res|au plus|mots-cl[ée]s|transcription", titre, re.I):
        return None
    # Une description qui recopie la transcription n'est pas un résumé.
    if _recopie(description, transcription):
        return None
    # Règle 7 : une année qui n'est ni dite, ni donnée par l'archiviste, est inventée.
    sources = set(ANNEE.findall(transcription)) | ({str(annee)} if annee else set())
    proposees = set(ANNEE.findall(f"{titre} {description} {' '.join(mots_cles)}"))
    if proposees - sources:
        return None
    return Fiche(titre, description, mots_cles)


def _minutage(secondes: float) -> str:
    total = int(round(secondes))
    return f"{total // 60}:{total % 60:02d}"


def fiche_sans_parole(sequence: Sequence, archive: Archive) -> None:
    """Titre et description sourcés pour une séquence sans parole transcrite."""
    lieu = sequence.lieu or archive.lieu
    annee = sequence.annee or archive.annee
    contexte = ", ".join(str(x) for x in (lieu, annee) if x)
    sequence.titre = f"{archive.titre}, partie {sequence.numero}"[:300]
    sequence.description = (
        f"Extrait de « {archive.titre} »"
        + (f" ({contexte})" if contexte else "")
        + f", de {_minutage(sequence.debut_s)} à {_minutage(sequence.fin_s)}."
        " Aucune parole transcrite dans cet extrait : décrivez ce qu'on y voit."
    )


def _proposition(sequence: Sequence, *, par_ia: bool) -> dict:
    return {
        "sequence_id": str(sequence.id),
        "titre": sequence.titre,
        "description": sequence.description,
        "par_ia": par_ia,
    }


def proposer_fiches(
    db: Session, archive_id: uuid.UUID, generer: Generateur | None = None
) -> int:
    """Propose titre, description et mots-clés pour chaque séquence non validée.

    Renvoie le nombre de propositions retenues. Rien n'est validé ici (`db.commit()`
    par l'appelant). Lève ModeleInjoignable si le service ne répond pas.
    """
    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")
    if not (archive.options_ia or {}).get("titres"):
        return 0
    generer = generer or generer_llama_cpp

    sequences = list(
        db.scalars(
            select(Sequence)
            .where(Sequence.archive_id == archive_id)
            .order_by(Sequence.numero)
        )
    )
    retenues = rejetees = 0
    # M-05 : la correction de l'archiveur (C6) écrase le titre de la séquence. On garde
    # ce qui a été proposé, pour mesurer ce qu'il garde, retouche ou réécrit.
    propositions: list[dict] = []
    for sequence in sequences:
        if "titres" in (sequence.validations or {}):
            continue  # validée par l'archiveur : on n'y touche plus
        transcription = " ".join(
            t.strip()
            for t in db.scalars(
                select(Segment.texte)
                .where(Segment.sequence_id == sequence.id)
                .order_by(Segment.debut_s)
            )
        ).strip()
        if not transcription:
            # Rien de dit (musique, images seules) : le modèle n'a rien à lire et ne doit
            # rien inventer (règle 7). On propose quand même un titre tiré de ce qui est
            # connu (titre, lieu, année de l'archive, minutage), à vérifier en C6.
            fiche_sans_parole(sequence, archive)
            propositions.append(_proposition(sequence, par_ia=False))
            retenues += 1
            continue
        annee = sequence.annee or archive.annee
        reponse = generer(
            CONSIGNE, message_pour(transcription, sequence.lieu or archive.lieu, annee)
        )
        fiche = lire_fiche(reponse, transcription, annee)
        if fiche is None:
            rejetees += 1
            continue  # reste « À écrire »
        # Lieu et année : jamais modifiés (ils viennent du formulaire de dépôt).
        sequence.titre = fiche.titre
        sequence.description = fiche.description
        sequence.mots_cles = fiche.mots_cles
        propositions.append(_proposition(sequence, par_ia=True))
        retenues += 1
    db.flush()
    journal.ecrire(
        db,
        acteur="ia",
        action="titres_proposes",
        objet=archive,
        details={
            "retenues": retenues,
            "rejetees": rejetees,
            "modele": f"{settings.llm_depot}/{settings.llm_fichier}",
            "valides": False,
            "propositions": propositions,
        },
    )
    return retenues


def telecharger_modele() -> str:
    """Télécharge le GGUF (révision figée) dans DOSSIER_MODELES/llm, un vrai fichier."""
    from huggingface_hub import hf_hub_download

    return hf_hub_download(
        settings.llm_depot,
        settings.llm_fichier,
        revision=settings.llm_revision,
        local_dir=f"{settings.dossier_modeles}/llm",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Titres proposés (modèle local).")
    parser.add_argument("--telecharger", action="store_true")
    parser.add_argument("transcription", nargs="?", help="texte à résumer (essai)")
    args = parser.parse_args()
    if args.telecharger:
        print(f"Modèle prêt : {telecharger_modele()}")
        return
    if not args.transcription:
        parser.error("indiquer une transcription, ou --telecharger")
    reponse = generer_llama_cpp(CONSIGNE, message_pour(args.transcription, None, None))
    print(reponse)
    print("→ retenue" if lire_fiche(reponse, args.transcription, None) else "→ rejetée")


if __name__ == "__main__":
    main()
