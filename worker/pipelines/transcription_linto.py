"""Moteur de transcription LinTO, pour la derja seulement (PX-08, mesure M-01).

`linagora/linto-asr-ar-tn-0.1` est un modèle Kaldi adapté au tunisien (Apache-2.0), lu
avec Vosk sur le processeur. Il garde le français et l'anglais mêlés en lettres latines.
Cette classe se présente comme un modèle faster-whisper : le reste du pipeline
(minutage, mots incertains, « non relu ») ne change pas.

- Règle 5 : lu sur le disque, sans réseau. Les poids (542 Mo) sont téléchargés une fois,
  à révision figée et empreinte vérifiée :
  `python -m pipelines.transcription_linto --telecharger`.
- Activé par `LINTO_DERJA=true` seulement : sinon, rien ne change.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import zipfile
from collections.abc import Iterator
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from app.core.config import settings

MODELE = "linagora/linto-asr-ar-tn-0.1"
REVISION = "8ad50ec266ecfba2aec33579b4434384c97eb49a"
EMPREINTE_ZIP = "64e999b1bc27237e714ff6650fc7bd86d5ce10eb8d410c3495f46496da5d577d"
FREQUENCE = 16000
# Kaldi rend des tours de parole parfois très longs : on les coupe pour que les
# sous-titres et le découpage en séquences gardent un minutage fin.
PAUSE_S = 0.8
PASSAGE_MAX_S = 7.0


def dossier_modele() -> Path:
    return Path(settings.dossier_modeles) / "linto-asr-ar-tn-0.1"


def decouper(mots: list[dict]) -> list[list[dict]]:
    """Passages coupés aux pauses, ou au bout de `PASSAGE_MAX_S`, sans perdre un mot."""
    passages: list[list[dict]] = []
    for mot in mots:
        if passages:
            courant = passages[-1]
            pause = mot["start"] - courant[-1]["end"]
            if pause < PAUSE_S and mot["end"] - courant[0]["start"] <= PASSAGE_MAX_S:
                courant.append(mot)
                continue
        passages.append([mot])
    return passages


def segment(mots: list[dict]) -> SimpleNamespace:
    """Un passage, sous la forme d'un segment de faster-whisper."""
    moyenne = sum(m.get("conf", 1.0) for m in mots) / len(mots)
    return SimpleNamespace(
        start=mots[0]["start"],
        end=mots[-1]["end"],
        text=" ".join(m["word"] for m in mots),
        avg_logprob=math.log(max(moyenne, 1e-6)),
        words=[
            SimpleNamespace(word=f" {m['word']}", probability=m.get("conf", 1.0))
            for m in mots
        ],
    )


class ModeleLinto:
    """Même méthode `transcribe` que `faster_whisper.WhisperModel`."""

    def __init__(self, dossier: Path) -> None:
        if not (dossier / "am").is_dir():
            raise RuntimeError(
                "Le modèle LinTO (derja) est absent. Téléchargez-le avec "
                "« python -m pipelines.transcription_linto --telecharger », "
                "ou remettez LINTO_DERJA=false."
            )
        from vosk import Model, SetLogLevel  # import tardif : inutile aux tests

        SetLogLevel(-1)
        self.modele = Model(str(dossier))

    def _reconnaisseur(self) -> Any:
        from vosk import KaldiRecognizer

        reconnaisseur = KaldiRecognizer(self.modele, FREQUENCE)
        reconnaisseur.SetWords(True)
        return reconnaisseur

    def transcribe(self, audio: Any, **_options: Any) -> tuple[Iterator[Any], Any]:
        """`audio` : signal 16 kHz mono en float32. Les options de Whisper sont ignorées."""
        return self._segments(audio), SimpleNamespace(language="ar")

    def _segments(self, audio: Any) -> Iterator[SimpleNamespace]:
        reconnaisseur = self._reconnaisseur()
        pas = FREQUENCE // 2  # une demi-seconde, comme dans la mesure M-01
        for debut in range(0, len(audio), pas):
            # Retour exact aux entiers 16 bits décodés par ffmpeg.
            bloc = (audio[debut : debut + pas] * 32768.0).clip(-32768, 32767)
            if reconnaisseur.AcceptWaveform(bloc.astype("int16").tobytes()):
                yield from self._passages(reconnaisseur.Result())
        yield from self._passages(reconnaisseur.FinalResult())

    def _passages(self, resultat: str) -> Iterator[SimpleNamespace]:
        mots = [m for m in json.loads(resultat).get("result", []) if m["word"].strip()]
        for passage in decouper(mots):
            yield segment(passage)


def telecharger() -> Path:
    """Télécharge les poids une fois (seul moment où le réseau sert), puis les vérifie."""
    from huggingface_hub import hf_hub_download

    cible = dossier_modele()
    archive = Path(
        hf_hub_download(
            MODELE,
            "vosk-model.zip",
            revision=REVISION,
            cache_dir=settings.dossier_modeles,
        )
    )
    empreinte = hashlib.sha256()
    with archive.open("rb") as f:
        for bloc in iter(lambda: f.read(1 << 20), b""):
            empreinte.update(bloc)
    if empreinte.hexdigest() != EMPREINTE_ZIP:
        raise RuntimeError(
            "Empreinte du modèle LinTO inattendue : rien n'est installé."
        )
    with zipfile.ZipFile(archive) as contenu:
        for membre in contenu.infolist():
            # L'archive range tout sous « vosk-model/ ».
            nom = membre.filename.removeprefix("vosk-model/")
            if not nom or membre.is_dir():
                continue
            sortie = (cible / nom).resolve()
            if not sortie.is_relative_to(cible.resolve()):
                raise RuntimeError("Chemin inattendu dans l'archive du modèle.")
            sortie.parent.mkdir(parents=True, exist_ok=True)
            with contenu.open(membre) as entree, sortie.open("wb") as f:
                while bloc := entree.read(1 << 20):
                    f.write(bloc)
    return cible


def main() -> None:
    parser = argparse.ArgumentParser(description="Modèle LinTO pour la derja (Vosk).")
    parser.add_argument("--telecharger", action="store_true", required=True)
    parser.parse_args()
    print(f"Modèle LinTO prêt dans {telecharger()}.")


if __name__ == "__main__":
    main()
