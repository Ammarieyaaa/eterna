"""Mesure 1 (M-01) : taux d'erreur de la transcription en derja (WER).

Compare, sur la même référence transcrite à la main, la transcription de Whisper
(faster-whisper, réglages du pipeline P-02) et celle du modèle LinTO adapté au tunisien
(`linagora/linto-asr-ar-tn-0.1`, modèle Kaldi lu avec Vosk, cité dans docs/sources.md,
arXiv 2504.02604).

Règles :
- Règle 5 : tout tourne sur la machine. Les modèles sont lus sur le disque ; aucun audio
  ni aucun texte n'est envoyé à un service en ligne.
- Les audios, la référence et les transcriptions produites restent HORS du dépôt :
  le script refuse un corpus ou un dossier de sortie situé dans le dépôt.
- Aucun chiffre n'est écrit à la main : on recopie dans docs/mesures.md le tableau
  imprimé par ce script, avec la date et la machine qu'il indique.

Corpus : un dossier hors du dépôt, avec pour chaque extrait un audio (ou une vidéo) et sa
référence du même nom : `extrait1.wav` + `extrait1.txt`, `extrait2.mp4` + `extrait2.txt`…
Conventions de la référence (les mêmes que les jeux de données LinTO) : derja en
écriture arabe, mots français en lettres latines, nombres en chiffres ; `[rires]`,
`[inaudible]`… entre crochets sont ignorés.

Exemple, dans le conteneur du worker (voir docs/mesures.md, « Mesure 1 ») :
    python /srv/notebooks/mesure_wer.py --corpus /mesures/derja \
        --whisper small --linto /srv/modeles/linto --sortie /mesures/resultats
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import time
import unicodedata
import zipfile
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

DEPOT = Path(__file__).resolve().parents[1]
MODELE_LINTO = "linagora/linto-asr-ar-tn-0.1"
FREQUENCE = 16000
EXTENSIONS_AUDIO = {
    ".wav",
    ".mp3",
    ".m4a",
    ".ogg",
    ".opus",
    ".flac",
    ".mp4",
    ".mov",
    ".mkv",
    ".webm",
}
# Le ticket demande 5 minutes de référence ; en dessous, le résultat est signalé.
DUREE_CONSEILLEE_S = 5 * 60

# --- Normalisation du texte -------------------------------------------------------------

# Voyelles brèves et signes de lecture arabes (tachkil), et le tatwil (allongement).
_TACHKIL = re.compile("[ؐ-ًؚ-ٰٟۖ-ۭـ]")
_CROCHETS = re.compile(r"\[[^\]]*\]")
# Variantes de lettres arabes ramenées à une seule forme (conventions habituelles en
# évaluation de la reconnaissance vocale de l'arabe).
_LETTRES = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه"})
# Chiffres arabes orientaux (٠-٩) et persans (۰-۹) écrits en chiffres latins.
_CHIFFRES = str.maketrans(
    {
        **{chr(0x0660 + i): str(i) for i in range(10)},
        **{chr(0x06F0 + i): str(i) for i in range(10)},
    }
)


def normaliser(texte: str) -> str:
    """Texte comparable : minuscules, sans ponctuation, chiffres et lettres unifiés.

    Appliquée de la même façon à la référence et aux transcriptions des modèles.
    """
    texte = unicodedata.normalize("NFKC", texte)
    texte = _CROCHETS.sub(" ", texte)
    texte = texte.casefold()
    texte = _TACHKIL.sub("", texte)
    texte = texte.translate(_LETTRES).translate(_CHIFFRES)
    # Ponctuation et symboles (latins et arabes : ، ؛ ؟ « » …) remplacés par une espace,
    # pour que « l'archive » et « l archive » comptent pareil.
    texte = "".join(" " if unicodedata.category(c)[0] in "PS" else c for c in texte)
    return " ".join(texte.split())


# --- Corpus -----------------------------------------------------------------------------


@dataclass(frozen=True)
class Extrait:
    nom: str
    audio: Path
    reference: str


def verifier_hors_depot(chemin: Path, quoi: str) -> None:
    """Les enregistrements des intervenants ne doivent jamais entrer dans le dépôt."""
    chemin = chemin.resolve()
    if chemin == DEPOT or DEPOT in chemin.parents:
        raise SystemExit(
            f"{quoi} ({chemin}) est dans le dépôt. Les audios, la référence et les "
            "transcriptions restent hors du dépôt (sur Drive ou dans un dossier local)."
        )


def lire_corpus(dossier: Path) -> list[Extrait]:
    """Associe chaque audio à sa référence `.txt` du même nom."""
    verifier_hors_depot(dossier, "Le corpus")
    if not dossier.is_dir():
        raise SystemExit(f"Dossier introuvable : {dossier}")
    extraits: list[Extrait] = []
    sans_reference: list[str] = []
    for audio in sorted(dossier.iterdir()):
        if audio.suffix.lower() not in EXTENSIONS_AUDIO:
            continue
        reference = audio.with_suffix(".txt")
        if not reference.is_file():
            sans_reference.append(audio.name)
            continue
        texte = reference.read_text(encoding="utf-8")
        if not normaliser(texte):
            raise SystemExit(f"Référence vide après normalisation : {reference.name}")
        extraits.append(Extrait(audio.stem, audio, texte))
    if sans_reference:
        raise SystemExit("Audio sans référence .txt : " + ", ".join(sans_reference))
    if not extraits:
        raise SystemExit(f"Aucun audio avec sa référence dans {dossier}")
    return extraits


# --- Audio ------------------------------------------------------------------------------


def pcm16(chemin: Path) -> bytes:
    """Décode l'audio en 16 kHz mono, entiers 16 bits (en local, avec ffmpeg)."""
    if shutil.which("ffmpeg") is None:
        raise SystemExit("ffmpeg est introuvable.")
    return subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-i",
            str(chemin),
            "-f",
            "s16le",
            "-ac",
            "1",
            "-ar",
            str(FREQUENCE),
            "-",
        ],
        capture_output=True,
        check=True,
        timeout=3600,
    ).stdout


def duree_s(brut: bytes) -> float:
    return len(brut) / 2 / FREQUENCE


# --- Modèles ----------------------------------------------------------------------------

# Un modèle prend le chemin de l'audio et ses échantillons, et rend le texte transcrit.
Transcripteur = Callable[[Path, bytes], str]


def transcripteur_whisper(nom: str) -> Transcripteur:
    """Whisper avec exactement les réglages du pipeline (worker/pipelines/transcription)."""
    from pipelines.transcription import charger_modele, transcrire

    modele = charger_modele(nom)  # chargé avant le chronomètre

    def transcrire_extrait(audio: Path, _brut: bytes) -> str:
        return " ".join(s.texte for s in transcrire(str(audio), "derja", modele))

    return transcrire_extrait


def transcripteur_pipeline() -> Transcripteur:
    """Ce que fait le produit pour une archive en derja, quel que soit le moteur réglé."""
    from pipelines.transcription import charger_modele, nom_modele, transcrire

    modele = charger_modele(nom_modele("derja"))  # chargé avant le chronomètre

    def transcrire_extrait(audio: Path, _brut: bytes) -> str:
        return " ".join(s.texte for s in transcrire(str(audio), "derja", modele))

    return transcrire_extrait


def transcripteur_linto(dossier: Path) -> Transcripteur:
    """Modèle LinTO tunisien (Kaldi), lu avec Vosk, sans réseau."""
    try:
        from vosk import KaldiRecognizer, Model, SetLogLevel
    except ImportError as erreur:
        raise SystemExit(
            "Le paquet vosk manque : pip install -r notebooks/requirements-mesures.txt"
        ) from erreur
    if not dossier.is_dir():
        raise SystemExit(
            f"Modèle LinTO introuvable : {dossier}. Le télécharger une fois avec "
            "--telecharger-linto <dossier>."
        )
    SetLogLevel(-1)
    modele = Model(str(dossier_modele_vosk(dossier)))

    def transcrire_extrait(_audio: Path, brut: bytes) -> str:
        reconnaisseur = KaldiRecognizer(modele, FREQUENCE)
        morceaux: list[str] = []
        pas = FREQUENCE  # une demi-seconde d'audio (2 octets par échantillon)
        for i in range(0, len(brut), pas):
            if reconnaisseur.AcceptWaveform(brut[i : i + pas]):
                morceaux.append(json.loads(reconnaisseur.Result()).get("text", ""))
        morceaux.append(json.loads(reconnaisseur.FinalResult()).get("text", ""))
        return " ".join(m for m in morceaux if m)

    return transcrire_extrait


def dossier_modele_vosk(racine: Path) -> Path:
    """Dossier du modèle Vosk (celui qui contient `am/` et `conf/`) sous `racine`."""
    for candidat in [racine, *sorted(p for p in racine.rglob("*") if p.is_dir())]:
        if (candidat / "am").is_dir() and (candidat / "conf").is_dir():
            return candidat
    raise SystemExit(f"Aucun modèle Vosk (dossiers am/ et conf/) dans {racine}")


def telecharger_linto(dossier: Path) -> Path:
    """Télécharge une fois le modèle LinTO (Apache-2.0, 542 Mo) ; aucun audio n'est envoyé.

    Le dépôt Hugging Face fournit le modèle complet dans `vosk-model.zip`.
    """
    from huggingface_hub import hf_hub_download

    dossier.mkdir(parents=True, exist_ok=True)
    archive = Path(
        hf_hub_download(MODELE_LINTO, "vosk-model.zip", local_dir=str(dossier))
    )
    with zipfile.ZipFile(archive) as contenu:
        contenu.extractall(dossier)
    archive.unlink()  # la place disque compte : on ne garde que le modèle décompressé
    return dossier_modele_vosk(dossier)


# --- Score ------------------------------------------------------------------------------


@dataclass
class Resultat:
    modele: str
    wer: float
    cer: float
    substitutions: int
    suppressions: int
    insertions: int
    mots_reference: int
    duree_traitement_s: float
    duree_audio_s: float
    par_extrait: list[dict] = field(default_factory=list)

    @property
    def temps_reel(self) -> float:
        """Secondes de calcul par seconde d'audio (moins de 1 : plus rapide que l'audio)."""
        return (
            self.duree_traitement_s / self.duree_audio_s if self.duree_audio_s else 0.0
        )


def scorer(references: list[str], hypotheses: list[str]) -> dict:
    """WER et CER sur tout le corpus (et non la moyenne des extraits), après normalisation."""
    import jiwer

    refs = [normaliser(r) for r in references]
    hyps = [normaliser(h) for h in hypotheses]
    mots = jiwer.process_words(refs, hyps)
    return {
        "wer": mots.wer,
        "cer": jiwer.cer(refs, hyps),
        "substitutions": mots.substitutions,
        "suppressions": mots.deletions,
        "insertions": mots.insertions,
        "mots_reference": mots.hits + mots.substitutions + mots.deletions,
    }


def evaluer(
    nom: str,
    transcripteur: Transcripteur,
    extraits: Iterable[Extrait],
    audios: dict[str, bytes],
) -> Resultat:
    extraits = list(extraits)
    hypotheses: list[str] = []
    par_extrait: list[dict] = []
    total = 0.0
    for extrait in extraits:
        debut = time.perf_counter()
        texte = transcripteur(extrait.audio, audios[extrait.nom])
        duree = time.perf_counter() - debut
        total += duree
        hypotheses.append(texte)
        score = scorer([extrait.reference], [texte])
        par_extrait.append(
            {
                "extrait": extrait.nom,
                "wer": score["wer"],
                "duree_s": duree,
                "texte": texte,
            }
        )
    score = scorer([e.reference for e in extraits], hypotheses)
    return Resultat(
        modele=nom,
        duree_traitement_s=total,
        duree_audio_s=sum(duree_s(audios[e.nom]) for e in extraits),
        par_extrait=par_extrait,
        **score,
    )


# --- Rapport ----------------------------------------------------------------------------


def machine() -> dict[str, str]:
    """Description de la machine, à recopier avec les chiffres."""
    cpu = platform.processor() or platform.machine()
    ram = "inconnue"
    try:
        for ligne in Path("/proc/cpuinfo").read_text().splitlines():
            if ligne.startswith("model name"):
                cpu = ligne.split(":", 1)[1].strip()
                break
        for ligne in Path("/proc/meminfo").read_text().splitlines():
            if ligne.startswith("MemTotal"):
                ram = f"{nombre(int(ligne.split()[1]) / 1024 / 1024)} Go"
                break
    except OSError:
        pass
    return {
        "cpu": f"{cpu} ({os.cpu_count()} cœurs logiques)",
        "ram": ram,
        "gpu": "aucun (calcul sur CPU)",
        "systeme": f"{platform.system()} {platform.release()}",
    }


def nombre(x: float, decimales: int = 1) -> str:
    """Nombre écrit à la française (virgule décimale)."""
    return f"{x:.{decimales}f}".replace(".", ",")


def pourcent(x: float) -> str:
    return f"{nombre(x * 100)} %"


def tableau(resultats: list[Resultat], infos: dict[str, str], date: str) -> str:
    duree_audio = resultats[0].duree_audio_s if resultats else 0.0
    lignes = [
        f"Mesure du {date}, {nombre(duree_audio / 60)} min d'audio de référence.",
        f"Machine : {infos['cpu']}, RAM {infos['ram']}, {infos['gpu']}, {infos['systeme']}.",
        "",
        "| Modèle | WER | CER | Substitutions / suppressions / insertions | Durée de traitement | Temps de calcul par seconde d'audio |",
        "|---|---|---|---|---|---|",
    ]
    for r in resultats:
        lignes.append(
            f"| {r.modele} | {pourcent(r.wer)} | {pourcent(r.cer)} | "
            f"{r.substitutions} / {r.suppressions} / {r.insertions} (sur {r.mots_reference} mots) | "
            f"{nombre(r.duree_traitement_s, 0)} s | {nombre(r.temps_reel, 2)} s |"
        )
    if duree_audio < DUREE_CONSEILLEE_S:
        lignes += [
            "",
            (
                f"Attention : moins de {DUREE_CONSEILLEE_S // 60} minutes de référence ; "
                "le résultat est fragile et doit être présenté comme tel."
            ),
        ]
    return "\n".join(lignes)


def ecrire_sortie(
    dossier: Path, resultats: list[Resultat], infos: dict, date: str
) -> Path:
    """Détail par extrait et textes produits, hors du dépôt (ce sont des transcriptions)."""
    verifier_hors_depot(dossier, "Le dossier de sortie")
    dossier.mkdir(parents=True, exist_ok=True)
    fichier = dossier / f"wer-{date}.json"
    contenu = {
        "date": date,
        "machine": infos,
        "resultats": [{**r.__dict__, "temps_reel": r.temps_reel} for r in resultats],
    }
    fichier.write_text(
        json.dumps(contenu, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return fichier


def arguments(argv: list[str] | None = None) -> argparse.Namespace:
    p = argparse.ArgumentParser(
        description="M-01 : WER de Whisper et de LinTO sur une référence derja transcrite à la main.",
    )
    p.add_argument(
        "--corpus", type=Path, help="dossier hors du dépôt : extrait.wav + extrait.txt"
    )
    p.add_argument(
        "--whisper",
        action="append",
        default=[],
        metavar="MODELE",
        help="modèle faster-whisper déjà téléchargé (ex. small) ; répétable",
    )
    p.add_argument(
        "--linto",
        type=Path,
        metavar="DOSSIER",
        help="dossier vosk-model du modèle LinTO tunisien",
    )
    p.add_argument(
        "--pipeline",
        action="store_true",
        help="le pipeline tel qu'il est réglé pour la derja (LINTO_DERJA, WHISPER_MODELE_DERJA)",
    )
    p.add_argument(
        "--sortie", type=Path, help="dossier hors du dépôt pour le détail JSON"
    )
    p.add_argument(
        "--telecharger-linto",
        type=Path,
        metavar="DOSSIER",
        help="télécharge une fois les poids de LinTO dans DOSSIER, puis s'arrête",
    )
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    # Console Windows : accents, guillemets et « CO₂ » s'affichent sans erreur.
    sys.stdout.reconfigure(encoding="utf-8")
    args = arguments(argv)
    if args.telecharger_linto:
        print(f"Modèle LinTO prêt : {telecharger_linto(args.telecharger_linto)}")
        return 0
    if not args.corpus or not (args.whisper or args.linto or args.pipeline):
        print(
            "Il faut --corpus et au moins un modèle (--whisper, --linto ou --pipeline). Voir --help.",
            file=sys.stderr,
        )
        return 2

    extraits = lire_corpus(args.corpus)
    audios = {e.nom: pcm16(e.audio) for e in extraits}
    modeles: list[tuple[str, Callable[[], Transcripteur]]] = [
        (
            f"Whisper {nom} (faster-whisper, int8)",
            lambda nom=nom: transcripteur_whisper(nom),
        )
        for nom in args.whisper
    ]
    if args.linto:
        modeles.append(
            (f"LinTO {MODELE_LINTO} (Vosk)", lambda: transcripteur_linto(args.linto))
        )

    if args.pipeline:
        from pipelines.transcription import nom_modele

        modeles.append(
            (f"Pipeline derja ({nom_modele('derja')})", transcripteur_pipeline)
        )

    resultats = []
    for nom, fabriquer in modeles:
        print(f"Transcription avec {nom}…", file=sys.stderr)
        resultats.append(evaluer(nom, fabriquer(), extraits, audios))

    date = datetime.now(UTC).strftime("%Y-%m-%d")
    infos = machine()
    print(tableau(resultats, infos, date))
    if args.sortie:
        print(
            f"\nDétail : {ecrire_sortie(args.sortie, resultats, infos, date)}",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
