"""Sous-titres traduits en local, à relire par l'archiveur (P-04).

- Règle 5 : traduction sur la machine, avec M2M-100 418M (Meta, licence MIT) converti
  pour CTranslate2 (int8). Le modèle est lu sur le disque (`local_files_only`) ; le
  réseau ne sert qu'une fois : `python -m pipelines.sous_titres --telecharger`.
  NLLB-200 a été écarté : sa licence (CC-BY-NC) interdit l'usage commercial, or Eterna
  vend des licences.
- Règle 6 : tout sous-titre est créé « non relu » ; une ligne issue d'un passage qui
  contient des mots incertains est en plus marquée « à vérifier » (orange en C7).
- Règle 3 : on sous-titre, on ne double pas.

La derja n'existe pas dans M2M-100 : elle est traduite comme de l'arabe (sa
transcription est en écriture arabe). La qualité réelle est mesurée en M-01.
"""

from __future__ import annotations

import argparse
import uuid
from collections import defaultdict
from collections.abc import Sequence as Suite
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Protocol

from app.core.config import settings
from app.models import Archive, Segment, Sequence, SousTitre
from app.services import journal
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

LONGUEUR_LIGNE = 42
LIGNES_MAX = 2
DUREE_MIN_S = 1.0

# Code de langue d'Eterna → code M2M-100.
CODES_M2M: dict[str, str] = {
    "fr": "fr",
    "en": "en",
    "es": "es",
    "ar": "ar",
    "derja": "ar",
    "aeb": "ar",
    "wo": "wo",
    "ht": "ht",
    "ln": "ln",
    "de": "de",
    "it": "it",
    "pt": "pt",
}


class LangueNonPriseEnCharge(ValueError):
    """Langue absente de M2M-100 (par exemple l'amazigh)."""


def code_m2m(langue: str | None) -> str:
    code = CODES_M2M.get((langue or "").lower())
    if code is None:
        raise LangueNonPriseEnCharge(f"Langue non prise en charge : {langue}")
    return code


class Traducteur(Protocol):
    def traduire(self, textes: list[str], source: str, cible: str) -> list[str]: ...


class TraducteurM2M:
    """M2M-100 via CTranslate2, sur CPU. `source` et `cible` sont des codes M2M."""

    def __init__(self, dossier: str) -> None:
        import ctranslate2
        import sentencepiece

        self.modele = ctranslate2.Translator(dossier, device="cpu", compute_type="int8")
        self.spm = sentencepiece.SentencePieceProcessor(
            model_file=str(Path(dossier) / "sentencepiece.bpe.model")
        )

    def traduire(self, textes: list[str], source: str, cible: str) -> list[str]:
        if not textes:
            return []
        lots = [
            [f"__{source}__", *self.spm.encode(t, out_type=str), "</s>"] for t in textes
        ]
        resultats = self.modele.translate_batch(
            lots,
            target_prefix=[[f"__{cible}__"]] * len(lots),
            beam_size=2,
            max_batch_size=16,
        )
        # Le premier jeton est la langue cible (« __en__ ») : on l'enlève.
        return [self.spm.decode(r.hypotheses[0][1:]).strip() for r in resultats]


def _dossier_modele(local_files_only: bool = True) -> str:
    from huggingface_hub import snapshot_download

    return snapshot_download(
        settings.traduction_modele,
        revision=settings.traduction_revision,
        cache_dir=settings.dossier_modeles,
        local_files_only=local_files_only,
        allow_patterns=["*.bin", "*.json", "*.model"],
    )


@lru_cache(maxsize=1)
def charger_traducteur() -> TraducteurM2M:
    """Chargé une fois par processus, sans réseau (règle 5)."""
    return TraducteurM2M(_dossier_modele(local_files_only=True))


# --- Mise en forme -------------------------------------------------------------------


def couper_en_lignes(texte: str, longueur: int = LONGUEUR_LIGNE) -> list[str]:
    """Lignes de `longueur` caractères au plus, coupées entre les mots."""
    lignes: list[str] = []
    courante = ""
    for mot in texte.split():
        while len(mot) > longueur:  # mot plus long qu'une ligne : coupé net
            if courante:
                lignes.append(courante)
                courante = ""
            lignes.append(mot[:longueur])
            mot = mot[longueur:]
        if not courante:
            courante = mot
        elif len(courante) + 1 + len(mot) <= longueur:
            courante += f" {mot}"
        else:
            lignes.append(courante)
            courante = mot
    if courante:
        lignes.append(courante)
    return lignes


@dataclass(frozen=True)
class Ligne:
    debut_s: float
    fin_s: float
    texte: str  # une ou deux lignes, séparées par « \n »


def mettre_en_forme(texte: str, debut_s: float, fin_s: float) -> list[Ligne]:
    """Découpe un passage en sous-titres de 2 lignes au plus, au moins 1 s chacun.

    Le temps est réparti selon la longueur du texte de chaque sous-titre.
    """
    lignes = couper_en_lignes(texte.strip())
    if not lignes:
        return []
    blocs = [
        "\n".join(lignes[i : i + LIGNES_MAX]) for i in range(0, len(lignes), LIGNES_MAX)
    ]
    duree = max(fin_s - debut_s, 0.0)
    total = sum(len(b) for b in blocs)
    # Part du temps selon la longueur, jamais moins d'une seconde à l'écran.
    durees = [max(duree * len(b) / total, DUREE_MIN_S) for b in blocs]
    resultat: list[Ligne] = []
    debut = debut_s
    for bloc, d in zip(blocs, durees, strict=True):
        resultat.append(Ligne(round(debut, 3), round(debut + d, 3), bloc))
        debut += d
    return resultat


# --- Génération ----------------------------------------------------------------------


def generer_sous_titres(
    db: Session, archive_id: uuid.UUID, traducteur: Traducteur | None = None
) -> int:
    """Crée les sous-titres des langues choisies au dépôt, pour chaque séquence.

    Rien si l'archiveur n'a pas coché « Créer les sous-titres ». Les lignes déjà
    relues par l'archiveur ne sont jamais remplacées. Renvoie le nombre de lignes.
    Rien n'est validé ici (`db.commit()` par l'appelant).
    """
    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")
    options = archive.options_ia or {}
    langues = [lg.lower() for lg in options.get("langues_sous_titres") or []]
    if not options.get("sous_titres") or not langues:
        return 0

    sequences = list(
        db.scalars(select(Sequence).where(Sequence.archive_id == archive_id))
    )
    if not sequences:
        return 0
    ids = [s.id for s in sequences]
    segments = list(
        db.scalars(
            select(Segment)
            .where(Segment.sequence_id.in_(ids))
            .order_by(Segment.debut_s)
        )
    )
    langue_archive = (archive.langues or ["fr"])[0]

    # Couples (séquence, langue) déjà relus en partie : on n'y touche pas.
    relus = {
        (st.sequence_id, st.langue)
        for st in db.scalars(
            select(SousTitre).where(
                SousTitre.sequence_id.in_(ids), SousTitre.relu.is_(True)
            )
        )
    }
    db.execute(
        delete(SousTitre).where(
            SousTitre.sequence_id.in_(ids),
            SousTitre.langue.in_(langues),
            SousTitre.relu.is_(False),
        )
    )

    nombre = 0
    ignorees: set[str] = set()
    for cible in langues:
        try:
            code_cible = code_m2m(cible)
        except LangueNonPriseEnCharge:
            ignorees.add(cible)
            continue
        # Traduction par lots, une langue source à la fois.
        par_source: dict[str, list[Segment]] = defaultdict(list)
        for g in segments:
            if (g.sequence_id, cible) in relus:
                continue
            source = g.langue or langue_archive
            try:
                par_source[code_m2m(source)].append(g)
            except LangueNonPriseEnCharge:
                ignorees.add(source)
        a_faire = sorted(
            (g for groupe in par_source.values() for g in groupe),
            key=lambda g: g.debut_s,
        )
        textes: dict[uuid.UUID, str] = {}
        for code_source, groupe in par_source.items():
            if code_source == code_cible:
                traductions = [
                    g.texte for g in groupe
                ]  # même langue : la transcription
            else:
                traductions = (traducteur or charger_traducteur()).traduire(
                    [g.texte for g in groupe], code_source, code_cible
                )
            textes.update({g.id: t for g, t in zip(groupe, traductions, strict=True)})

        for g in a_faire:
            for ligne in mettre_en_forme(textes[g.id], g.debut_s, g.fin_s):
                db.add(
                    SousTitre(
                        sequence_id=g.sequence_id,
                        langue=cible,
                        debut_s=ligne.debut_s,
                        fin_s=ligne.fin_s,
                        texte=ligne.texte,
                        a_verifier=bool(g.mots_incertains),
                        relu=False,
                    )
                )
                nombre += 1
    db.flush()
    journal.ecrire(
        db,
        acteur="ia",
        action="sous_titres",
        objet=archive,
        details={
            "langues": langues,
            "lignes": nombre,
            # Absentes de M2M-100 (ex. amazigh) : pas de sous-titre, rien d'inventé.
            "langues_ignorees": sorted(ignorees),
            "modele": settings.traduction_modele,
            "relus": False,
        },
    )
    return nombre


# --- Exports -------------------------------------------------------------------------


def _horodatage(secondes: float, separateur: str) -> str:
    ms = max(0, round(secondes * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{separateur}{ms:03d}"


def _lignes(db: Session, sequence_id: uuid.UUID, langue: str) -> tuple[float, list]:
    sequence = db.get(Sequence, sequence_id)
    if sequence is None:
        raise ValueError(f"Séquence introuvable : {sequence_id}")
    lignes = list(
        db.scalars(
            select(SousTitre)
            .where(SousTitre.sequence_id == sequence_id, SousTitre.langue == langue)
            .order_by(SousTitre.debut_s)
        )
    )
    return sequence.debut_s, lignes


def formater_srt(lignes: Suite, origine_s: float = 0.0) -> str:
    """SRT : numéro, « 00:00:01,000 --> 00:00:03,500 », texte, ligne vide."""
    blocs = []
    for i, st in enumerate(lignes, start=1):
        debut = _horodatage(st.debut_s - origine_s, ",")
        fin = _horodatage(st.fin_s - origine_s, ",")
        blocs.append(f"{i}\n{debut} --> {fin}\n{st.texte.strip()}\n")
    return "\n".join(blocs)


def formater_vtt(lignes: Suite, origine_s: float = 0.0) -> str:
    blocs = ["WEBVTT\n"]
    for st in lignes:
        debut = _horodatage(st.debut_s - origine_s, ".")
        fin = _horodatage(st.fin_s - origine_s, ".")
        texte = st.texte.replace("-->", "→").strip()
        blocs.append(f"{debut} --> {fin}\n{texte}\n")
    return "\n".join(blocs)


def exporter_srt(db: Session, sequence_id: uuid.UUID, langue: str) -> str:
    """Sous-titres d'une séquence, timecodes relatifs à son début."""
    origine, lignes = _lignes(db, sequence_id, langue)
    return formater_srt(lignes, origine)


def exporter_vtt(db: Session, sequence_id: uuid.UUID, langue: str) -> str:
    origine, lignes = _lignes(db, sequence_id, langue)
    return formater_vtt(lignes, origine)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Sous-titres traduits (M2M-100, local)."
    )
    parser.add_argument("--telecharger", action="store_true")
    parser.add_argument("texte", nargs="?", help="phrase à traduire (essai)")
    parser.add_argument("--de", default="fr")
    parser.add_argument("--vers", default="en")
    args = parser.parse_args()
    if args.telecharger:
        print(f"Modèle prêt : {_dossier_modele(local_files_only=False)}")
        return
    if not args.texte:
        parser.error("indiquer une phrase, ou --telecharger")
    [traduction] = charger_traducteur().traduire(
        [args.texte], code_m2m(args.de), code_m2m(args.vers)
    )
    print(traduction)


if __name__ == "__main__":
    main()
