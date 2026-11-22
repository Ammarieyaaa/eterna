"""Transcription avec timecodes, en local : faster-whisper, ou LinTO pour la derja
si `LINTO_DERJA` est activé (PX-08, voir `transcription_linto`).

- Règle 5 : le modèle est lu sur le disque (`local_files_only=True`). Aucune archive ni
  aucun extrait ne quitte la machine ; les poids sont téléchargés une seule fois, à part,
  avec `python -m pipelines.transcription --telecharger`.
- Règle 6 : les segments écrits ici ne sont rattachés qu'à l'archive. Ils restent
  « non relus » tant que l'archiveur n'a pas validé la transcription de la séquence.
- Règle 3 : on transcrit pour sous-titrer ; aucune voix n'est copiée ni générée.
"""

from __future__ import annotations

import argparse
import math
import shutil
import subprocess
import uuid
from collections.abc import Iterable
from dataclasses import asdict, dataclass, field
from functools import lru_cache
from typing import Any, Protocol

from app.core.config import settings
from app.models import Archive, Segment, TachePreparation
from app.services import journal
from sqlalchemy import delete
from sqlalchemy.orm import Session

from pipelines import transcription_linto

ETAPE = "transcription"
# Un mot sous ce seuil de probabilité est signalé « incertain » à l'archiveur (C7).
SEUIL_MOT_INCERTAIN = 0.5
# Whisper ne connaît pas la derja : on lui demande de l'arabe, avec le modèle derja s'il existe.
LANGUES_DERJA = {"derja", "aeb"}


@dataclass(frozen=True)
class MotIncertain:
    """Mot peu sûr, repéré par sa position dans le texte du segment (caractères)."""

    mot: str
    debut: int
    fin: int
    probabilite: float


@dataclass(frozen=True)
class SegmentTranscrit:
    debut_s: float
    fin_s: float
    texte: str
    langue: str
    confiance: float
    mots_incertains: list[MotIncertain] = field(default_factory=list)


class ModeleTranscription(Protocol):
    """Ce que l'on attend de `faster_whisper.WhisperModel` (remplaçable dans les tests)."""

    def transcribe(self, audio: str, **options: Any) -> tuple[Iterable[Any], Any]: ...


def nom_modele(langue: str | None) -> str:
    """Modèle à utiliser : pour la derja, LinTO ou le modèle derja s'il est configuré."""
    if langue in LANGUES_DERJA and settings.linto_derja:
        return transcription_linto.MODELE
    if langue in LANGUES_DERJA and settings.whisper_modele_derja:
        return settings.whisper_modele_derja
    return settings.whisper_modele


@lru_cache(maxsize=2)
def charger_modele(nom: str) -> ModeleTranscription:
    """Charge le modèle une seule fois par processus, sans réseau."""
    if nom == transcription_linto.MODELE:
        return transcription_linto.ModeleLinto(transcription_linto.dossier_modele())
    from faster_whisper import WhisperModel  # import tardif : lourd, inutile aux tests

    return WhisperModel(
        nom,
        device="cpu",
        compute_type="int8",
        download_root=settings.dossier_modeles,
        local_files_only=True,
    )


def confiance(avg_logprob: float) -> float:
    """Probabilité moyenne des jetons du segment, entre 0 et 1."""
    return round(min(1.0, max(0.0, math.exp(avg_logprob))), 3)


def _texte_et_mots_incertains(segment: Any) -> tuple[str, list[MotIncertain]]:
    """Texte du segment et mots incertains, avec leur position dans ce texte."""
    mots = list(getattr(segment, "words", None) or [])
    if not mots:
        return segment.text.strip(), []

    texte_brut = "".join(m.word for m in mots)
    decalage = len(texte_brut) - len(texte_brut.lstrip())
    texte = texte_brut.strip()

    incertains: list[MotIncertain] = []
    position = 0
    for m in mots:
        debut_brut, position = position, position + len(m.word)
        if m.probability >= SEUIL_MOT_INCERTAIN or not m.word.strip():
            continue
        espaces = len(m.word) - len(m.word.lstrip())
        debut = debut_brut + espaces - decalage
        mot = m.word.strip()
        incertains.append(
            MotIncertain(
                mot=mot,
                debut=debut,
                fin=debut + len(mot),
                probabilite=round(float(m.probability), 3),
            )
        )
    return texte, incertains


FREQUENCE_WHISPER = 16000


def charger_audio(chemin: str) -> Any:
    """Décode n'importe quel fichier audio ou vidéo en signal 16 kHz mono (float32).

    On décode avec ffmpeg plutôt que de laisser faire faster-whisper : il passe par
    PyAV, dont les versions récentes (19+) ont retiré une option qu'il utilise.
    """
    import numpy as np

    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg est introuvable : impossible de lire l'audio.")
    brut = subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-protocol_whitelist",
            "file",
            "-i",
            chemin,
            "-f",
            "s16le",
            "-ac",
            "1",
            "-ar",
            str(FREQUENCE_WHISPER),
            "-",
        ],
        capture_output=True,
        check=True,
        timeout=3600,
    ).stdout
    return np.frombuffer(brut, np.int16).astype(np.float32) / 32768.0


def transcrire(
    chemin_audio: str,
    langue: str | None = None,
    modele: ModeleTranscription | None = None,
) -> list[SegmentTranscrit]:
    """Transcrit un fichier audio ou vidéo (décodé en local par ffmpeg).

    `langue` : code de la langue parlée (« fr », « ar », « derja »…) ; détectée si absente.
    Les timecodes rendus sont croissants et sans chevauchement.
    """
    if settings.modeles_simules and modele is None:
        return _transcrire_simule(chemin_audio)
    modele = modele or charger_modele(nom_modele(langue))
    langue_whisper = "ar" if langue in LANGUES_DERJA else langue

    segments, info = modele.transcribe(
        charger_audio(chemin_audio),
        language=langue_whisper,
        vad_filter=True,
        word_timestamps=True,
    )
    langue_segment = langue or getattr(info, "language", None) or "inconnue"

    resultat: list[SegmentTranscrit] = []
    fin_precedente = 0.0
    for segment in segments:
        texte, incertains = _texte_et_mots_incertains(segment)
        if not texte:
            continue
        debut = max(float(segment.start), fin_precedente)
        fin = max(float(segment.end), debut)
        resultat.append(
            SegmentTranscrit(
                debut_s=round(debut, 2),
                fin_s=round(fin, 2),
                texte=texte,
                langue=langue_segment,
                confiance=confiance(segment.avg_logprob),
                mots_incertains=incertains,
            )
        )
        fin_precedente = fin
    return resultat


def _duree_media(chemin: str) -> float:
    resultat = subprocess.run(
        ["ffprobe", "-v", "error", "-protocol_whitelist", "file"]
        + ["-show_entries", "format=duration"]
        + ["-of", "default=nw=1:nk=1", chemin],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(resultat.stdout.strip())


def _transcrire_simule(chemin_audio: str) -> list[SegmentTranscrit]:
    """Test de bout en bout (CI-05, `MODELES_SIMULES=true`) : phrases fixes, aucun modèle.

    Seule la durée du fichier est lue ; rien n'est transcrit. Règle 6 : ces segments
    restent « non relus » comme les vrais.
    """
    from app.services.simules import segments_simules

    return [
        SegmentTranscrit(
            debut_s=debut, fin_s=fin, texte=texte, langue="fr", confiance=0.9
        )
        for debut, fin, texte in segments_simules(_duree_media(chemin_audio))
    ]


def enregistrer_segments(
    db: Session, archive_id: uuid.UUID, segments: list[SegmentTranscrit]
) -> list[Segment]:
    """Remplace la transcription non découpée de l'archive par `segments`.

    Seuls les segments sans séquence sont remplacés : une relance ne touche jamais
    au travail déjà découpé ou relu. Rien n'est validé ici (`db.commit()` par l'appelant).
    """
    db.execute(
        delete(Segment).where(
            Segment.archive_id == archive_id, Segment.sequence_id.is_(None)
        )
    )
    lignes = [
        Segment(
            archive_id=archive_id,
            debut_s=s.debut_s,
            fin_s=s.fin_s,
            texte=s.texte,
            langue=s.langue,
            confiance=s.confiance,
            mots_incertains=[asdict(m) for m in s.mots_incertains],
        )
        for s in segments
    ]
    db.add_all(lignes)
    db.flush()
    return lignes


def _tache(db: Session, archive_id: uuid.UUID) -> TachePreparation:
    tache = (
        db.query(TachePreparation)
        .filter_by(archive_id=archive_id, etape=ETAPE)
        .one_or_none()
    )
    if tache is None:
        tache = TachePreparation(archive_id=archive_id, etape=ETAPE)
        db.add(tache)
    return tache


def transcrire_archive(
    db: Session,
    archive_id: uuid.UUID,
    chemin_audio: str,
    langue: str | None = None,
    modele: ModeleTranscription | None = None,
) -> int:
    """Tâche du pipeline : transcrit l'archive, écrit les segments, journalise.

    Renvoie le nombre de segments. En cas d'échec, la tâche passe « echouee » avec
    un message en français, puis l'erreur est relancée pour RQ.
    """
    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")

    tache = _tache(db, archive_id)
    tache.statut, tache.progression, tache.message = "en_cours", 0, None
    db.commit()

    try:
        segments = transcrire(chemin_audio, langue=langue, modele=modele)
        enregistrer_segments(db, archive_id, segments)
        tache.statut, tache.progression = "terminee", 100
        tache.message = (
            f"{len(segments)} passages transcrits, à relire par l'archiveur."
        )
        journal.ecrire(
            db,
            acteur="ia",
            action="transcription",
            objet=archive,
            details={
                "segments": len(segments),
                "modele": nom_modele(langue) if modele is None else "fourni",
                "langue": langue or "detectee",
                "relue": False,
            },
        )
        db.commit()
    except Exception as erreur:
        db.rollback()
        tache = _tache(db, archive_id)
        tache.statut = "echouee"
        tache.message = f"La transcription a échoué : {erreur}"
        db.commit()
        raise
    return len(segments)


def telecharger_modele(nom: str) -> None:
    """Télécharge les poids une fois (seul moment où le réseau sert), avant toute archive."""
    from faster_whisper import WhisperModel

    WhisperModel(
        nom, device="cpu", compute_type="int8", download_root=settings.dossier_modeles
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Transcription locale (faster-whisper)."
    )
    parser.add_argument("audio", nargs="?", help="fichier audio ou vidéo à transcrire")
    parser.add_argument("--langue", help="fr, ar, derja… (détectée si absente)")
    parser.add_argument(
        "--telecharger",
        action="store_true",
        help="télécharger les poids du modèle dans DOSSIER_MODELES puis quitter",
    )
    args = parser.parse_args()

    if args.telecharger:
        nom = nom_modele(args.langue)
        if nom == transcription_linto.MODELE:
            transcription_linto.telecharger()
        else:
            telecharger_modele(nom)
        print(f"Modèle « {nom} » prêt dans {settings.dossier_modeles}.")
        return
    if not args.audio:
        parser.error("indiquer un fichier, ou --telecharger")

    for s in transcrire(args.audio, langue=args.langue):
        incertains = ", ".join(m.mot for m in s.mots_incertains)
        print(f"[{s.debut_s:7.2f} → {s.fin_s:7.2f}] ({s.confiance:.2f}) {s.texte}")
        if incertains:
            print(f"{'':20}incertains : {incertains}")


if __name__ == "__main__":
    main()
