"""Tâche RQ `preparer_archive` : enchaîne les étapes choisies par l'archiveur.

Règle 2 : le worker travaille sur une copie de l'original, dont il recalcule le
SHA-256 avant toute chose ; tout ce qu'il produit va dans le bucket `derives`.
Règle 8 : seules les étapes prévues au dépôt (`tache_preparation`) tournent.

Une étape en erreur garde son message et n'efface rien : les étapes déjà faites
restent faites, et l'archive ne passe pas « à vérifier ».

M-03 : CodeCarbon mesure la consommation d'énergie (kWh) et le temps de chaque
appel à `preparer_archive`. Le rapport est écrit dans le dossier indiqué par la
variable d'environnement `CODECARBON_OUTPUT_DIR`, sinon dans `/srv/mesures` (volume
Docker `mesures`, hors du dépôt). Les temps par étape sortent dans les logs du worker
(une ligne JSON par étape), lus par `scripts/mesure_cout.py`.
"""

from __future__ import annotations

import logging
import os
import shutil
import subprocess
import sys
import time
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from app.core.config import settings
from app.core.db import SessionLocal
from app.models import Archive, TachePreparation
from app.services import journal, stockage
from app.services.preparation import ETAPES
from sqlalchemy import select
from sqlalchemy.orm import Session

PAS_ENCORE = "Pas encore disponible dans ce prototype : étape passée."
# M-03 : dossier du rapport CodeCarbon (volume `mesures` du docker-compose).
DOSSIER_MESURES = "/srv/mesures"


def _logger_mesure() -> logging.Logger:
    """Logger des mesures M-03, configuré au premier usage.

    Le worker RQ ne configure que ses propres logs : sans ce gestionnaire, les lignes
    INFO de mesure seraient perdues. Une ligne = un objet JSON, rien d'autre.
    """
    logger = logging.getLogger("eterna.mesure")
    if not logger.handlers:
        sortie = logging.StreamHandler(sys.stdout)
        sortie.setFormatter(logging.Formatter("%(message)s"))
        logger.addHandler(sortie)
        logger.setLevel(logging.INFO)
    return logger


# Elles préparent les fichiers de travail (copie vérifiée, son) dans un dossier
# temporaire : à chaque relance, on les refait pour que les étapes suivantes les aient.
TOUJOURS_REJOUEES = ("verification", "audio")


class EtapeIndisponible(Exception):
    """L'étape n'est pas encore écrite (autre ticket) : on la passe sans erreur."""


@dataclass
class Contexte:
    db: Session
    archive: Archive
    dossier: Path
    original: Path | None = None
    audio: Path | None = None


# --- Étapes ----------------------------------------------------------------------


def etape_verification(ctx: Contexte) -> str:
    """Copie locale de l'original et SHA-256 recalculé : il doit être identique."""
    ctx.original = ctx.dossier / f"original{Path(ctx.archive.cle_original).suffix}"
    stockage.telecharger(ctx.archive.cle_original, ctx.original)
    empreinte = stockage.sha256_fichier(ctx.original)
    if empreinte != ctx.archive.empreinte_sha256:
        raise RuntimeError(
            "L'empreinte de l'original ne correspond plus à celle du dépôt."
        )
    return "Original intact : empreinte SHA-256 identique à celle du dépôt."


def _sonde(chemin: Path, *arguments: str) -> str:
    return subprocess.run(
        ["ffprobe", "-v", "error", *arguments, "-of", "csv=p=0", str(chemin)],
        check=True,
        capture_output=True,
        text=True,
        timeout=120,
    ).stdout.strip()


def etape_audio(ctx: Contexte) -> str:
    """Son en 16 kHz mono (format de Whisper), rangé comme couche dérivée.

    Un film muet (aucune piste son) est une vraie archive : on produit alors un silence
    de même durée, la transcription ne trouve rien et le découpage suit les plans.
    """
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg est introuvable sur le worker.")
    ctx.audio = ctx.dossier / "audio.wav"
    muet = not _sonde(
        ctx.original, "-select_streams", "a", "-show_entries", "stream=index"
    )
    if muet:
        duree = ctx.archive.duree_s or float(
            _sonde(ctx.original, "-show_entries", "format=duration")
        )
        entree = ["-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-t", f"{duree:.3f}"]
    else:
        entree = ["-protocol_whitelist", "file", "-i", str(ctx.original), "-vn"]
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-y",
            *entree,
            "-ac",
            "1",
            "-ar",
            "16000",
            str(ctx.audio),
        ],
        check=True,
        capture_output=True,
        timeout=3600,
    )
    stockage.deposer_derive(ctx.audio, f"archives/{ctx.archive.id}/audio.wav")
    if muet:
        return "Aucune piste son (film muet) : rien à transcrire."
    return "Son extrait (16 kHz, mono)."


def langue_transcription(langues: list[str]) -> str | None:
    """Langue donnée au modèle ; None : elle est détectée.

    PX-08 : avec LinTO activé, une archive déclarée derja et arabe part en derja, sinon
    Whisper la détecterait comme de l'arabe standard et LinTO ne servirait jamais.
    """
    if len(langues) == 1:
        return langues[0]
    if settings.linto_derja and {"derja", "aeb"} & set(langues):
        if set(langues) <= {"derja", "aeb", "ar"}:
            return "derja"
    return None


def etape_transcription(ctx: Contexte) -> str:
    from pipelines.transcription import transcrire_archive

    langues = ctx.archive.langues or []
    nombre = transcrire_archive(
        ctx.db,
        ctx.archive.id,
        str(ctx.audio),
        langue=langue_transcription(langues),
    )
    return f"{nombre} passages transcrits, à relire."


def etape_decoupage(ctx: Contexte) -> str:
    """P-03 : `pipelines.decoupage.decouper_archive(db, archive_id, chemin_original)`."""
    try:
        from pipelines.decoupage import decouper_archive
    except ImportError:
        raise EtapeIndisponible from None
    nombre = decouper_archive(ctx.db, ctx.archive.id, str(ctx.original))
    return f"{nombre} séquences proposées."


def etape_sous_titres(ctx: Contexte) -> str:
    """P-04 : sous-titres traduits en local (M2M-100), tous « non relus »."""
    from pipelines.sous_titres import generer_sous_titres

    nombre = generer_sous_titres(ctx.db, ctx.archive.id)
    langues = ", ".join((ctx.archive.options_ia or {}).get("langues_sous_titres") or [])
    return f"{nombre} lignes de sous-titres ({langues}), à relire."


def etape_sous_titres_simules(ctx: Contexte) -> str:
    from pipelines.simulation import sous_titres_simules

    nombre = sous_titres_simules(ctx.db, ctx.archive.id)
    return f"{nombre} sous-titres simulés, à relire."


def etape_titres_simules(ctx: Contexte) -> str:
    from pipelines.simulation import titres_simules

    nombre = titres_simules(ctx.db, ctx.archive.id)
    return f"{nombre} titres simulés, à vérifier."


def etape_prix_simules(ctx: Contexte) -> str:
    from pipelines.simulation import prix_simules

    nombre = prix_simules(ctx.db, ctx.archive.id)
    return f"{nombre} prix simulés, à valider."


def etape_restauration(ctx: Contexte) -> str:
    """Version restaurée à côté de l'original, jamais à sa place (règle 2)."""
    from pipelines.restauration import restaurer_archive, traitements

    restaurer_archive(ctx.db, ctx.archive, ctx.original, ctx.dossier)
    return (
        f"Version restaurée prête ({len(traitements())} traitements, original intact)."
    )


def etape_titres(ctx: Contexte) -> str:
    """P-12 : titres, descriptions et mots-clés proposés par un modèle local."""
    from pipelines.fiches import ModeleInjoignable, proposer_fiches

    try:
        nombre = proposer_fiches(ctx.db, ctx.archive.id)
    except ModeleInjoignable:
        # Facultatif : sans modèle, l'archiveur écrit lui-même en C6. Rien n'est bloqué.
        return "Modèle de langue injoignable : titres et descriptions à écrire en C6."
    return f"{nombre} titres et descriptions proposés, à vérifier."


def etape_indexation(ctx: Contexte) -> str:
    from pipelines.embeddings import indexer_archive

    nombre = indexer_archive(ctx.db, ctx.archive.id)
    return f"{nombre} passages indexés pour la recherche."


def etape_prix_proposes(ctx: Contexte) -> str:
    from pipelines.prix import proposer_prix_archive

    nombre = proposer_prix_archive(ctx.db, ctx.archive.id)
    return f"{nombre} prix proposés par l'IA, à valider par l'archiveur."


def etape_indisponible(ctx: Contexte) -> str:
    raise EtapeIndisponible


ETAPES_EXECUTABLES: dict[str, Callable[[Contexte], str]] = {
    "verification": etape_verification,
    "audio": etape_audio,
    "restauration": etape_restauration,
    "transcription": etape_transcription,
    "decoupage": etape_decoupage,
    "sous_titres": etape_sous_titres,
    "titres": etape_titres,
    "prix": etape_prix_proposes,
    "indexation": etape_indexation,
}


# Test de bout en bout (CI-05) : sans modèle, ces étapes écrivent des valeurs fixes.
ETAPES_SIMULEES: dict[str, Callable[[Contexte], str]] = {
    "sous_titres": etape_sous_titres_simules,
    "titres": etape_titres_simules,
    "prix": etape_prix_simules,
}


def etapes_executables() -> dict[str, Callable[[Contexte], str]]:
    """Les étapes à lancer : les vraies, avec les simulées par-dessus si `MODELES_SIMULES`."""
    if settings.modeles_simules:
        return {**ETAPES_EXECUTABLES, **ETAPES_SIMULEES}
    return ETAPES_EXECUTABLES


# --- Enchaînement ----------------------------------------------------------------


def _taches(db: Session, archive_id: uuid.UUID) -> dict[str, TachePreparation]:
    return {
        t.etape: t
        for t in db.scalars(
            select(TachePreparation).where(TachePreparation.archive_id == archive_id)
        )
    }


def executer(
    db: Session,
    archive_id: uuid.UUID,
    etapes: dict[str, Callable[[Contexte], str]] | None = None,
) -> str:
    """Exécute les étapes prévues dans l'ordre. Renvoie le statut final de l'archive."""
    etapes = etapes or etapes_executables()
    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")

    with stockage.dossier_temporaire() as dossier:
        ctx = Contexte(db=db, archive=archive, dossier=Path(dossier))
        for nom in ETAPES:
            tache = _taches(db, archive_id).get(nom)
            if tache is None:
                continue  # non choisie par l'archiveur
            if tache.statut == "terminee" and nom not in TOUJOURS_REJOUEES:
                continue  # déjà faite lors d'un essai précédent
            tache.statut, tache.progression, tache.message = "en_cours", 0, None
            db.commit()
            debut_etape = time.monotonic()
            try:
                message = etapes[nom](ctx)
                # M-03 : temps de chaque étape, pour docs/mesures.md.
                _journaliser_duree_etape(
                    str(archive_id), nom, time.monotonic() - debut_etape
                )
            except EtapeIndisponible:
                db.rollback()
                tache = _taches(db, archive_id)[nom]
                tache.statut, tache.progression, tache.message = (
                    "en_attente",
                    0,
                    PAS_ENCORE,
                )
                db.commit()
                continue
            # Toute erreur d'une étape (ffmpeg, modèle, base…) doit être enregistrée.
            except Exception as erreur:  # noqa: BLE001
                db.rollback()
                tache = _taches(db, archive_id)[nom]
                tache.statut = "echouee"
                tache.message = f"{ETAPES[nom]} : échec ({erreur})."
                db.commit()
                return db.get(Archive, archive_id).statut
            tache = _taches(db, archive_id)[nom]
            tache.statut, tache.progression, tache.message = "terminee", 100, message
            db.commit()

    archive = db.get(Archive, archive_id)
    archive.statut = "a_verifier"
    journal.ecrire(
        db,
        acteur="ia",
        action="archive.preparee",
        objet=archive,
        details={"etapes": sorted(_taches(db, archive_id))},
    )
    db.commit()
    return archive.statut


def preparer_archive(archive_id: str) -> str:
    """Point d'entrée RQ (file `eterna`), mis en file par `POST /archives`.

    M-03 : la mesure CodeCarbon est activée si le paquet est installé.
    Le rapport CSV est écrit dans CODECARBON_OUTPUT_DIR (variable d'env.),
    ou dans DOSSIER_MESURES si la variable est vide ou absente.
    Aucune archive, aucun secret n'est envoyé à l'extérieur : CodeCarbon
    s'appuie uniquement sur les compteurs locaux du système d'exploitation.
    """
    try:
        # Mode hors ligne : sans lui, CodeCarbon interroge un service en ligne pour
        # situer la machine. Le pays est donné ici, rien ne sort de la machine.
        from codecarbon import OfflineEmissionsTracker

        # Variable vide ou absente : le volume prévu, où l'utilisateur du conteneur
        # peut écrire (et non le dossier du code, en lecture seule pour lui).
        sortie = Path(os.environ.get("CODECARBON_OUTPUT_DIR") or DOSSIER_MESURES)
        sortie.mkdir(parents=True, exist_ok=True)
        tracker: OfflineEmissionsTracker | None = OfflineEmissionsTracker(
            project_name="eterna",
            country_iso_code=os.environ.get("CODECARBON_PAYS", "TUN"),
            output_dir=str(sortie),
            log_level="error",
            save_to_file=True,
        )
    except ImportError:
        tracker = None

    debut = time.monotonic()
    if tracker is not None:
        tracker.start()
    try:
        with SessionLocal() as db:
            return executer(db, uuid.UUID(archive_id))
    finally:
        duree = time.monotonic() - debut
        if tracker is not None:
            emissions = tracker.stop()
            # emissions est en kg CO₂-équivalent ; tracker.final_emissions_data
            # contient le détail (kWh, durée, machine…).
            kwh = getattr(tracker, "final_emissions_data", None)
            kwh_val = kwh.energy_consumed if kwh is not None else None
            if kwh_val is not None:
                _journaliser_mesure(archive_id, duree, kwh_val, emissions)


def _journaliser_duree_etape(archive_id: str, etape: str, duree_s: float) -> None:
    """Écrit le temps d'une étape (M-03), dans les logs seulement."""
    import json

    _logger_mesure().info(
        json.dumps(
            {"archive_id": archive_id, "etape": etape, "duree_s": round(duree_s, 2)},
            ensure_ascii=False,
        )
    )


def _journaliser_mesure(
    archive_id: str,
    duree_s: float,
    kwh: float,
    emissions_kg: float,
) -> None:
    """Écrit une ligne de log structurée pour M-03 (sans toucher au journal BD)."""
    import json

    _logger_mesure().info(
        json.dumps(
            {
                "archive_id": archive_id,
                "duree_s": round(duree_s, 2),
                "kwh": round(kwh, 6),
                "emissions_kg_co2eq": round(emissions_kg, 8),
            },
            ensure_ascii=False,
        )
    )
