"""Téléchargement en haute qualité d'une séquence licenciée (P-10, écran B7).

Règle 2 : le fichier est découpé **depuis une copie de l'original**, jamais en modifiant
l'original ; il est écrit dans `derives/`. Seule une licence active et non expirée y
donne droit (une licence suspendue par une demande de retrait, règle 10, n'y donne pas
droit). Les sous-titres et la version restaurée sont des couches produites par l'IA.
"""

from __future__ import annotations

import shutil
import subprocess
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models import Archive, Journal, Licence, Sequence, SousTitre
from app.models.base import maintenant_utc
from app.services import stockage

Qualite = Literal["originale", "1080p", "720p"]
SousTitres = Literal["incrustes", "fichier", "sans"]
MARGE_S = 5.0
# Débits supposés pour estimer la taille (affichée comme estimation, jamais comme mesure).
DEBITS_OCTETS_PAR_S = {"1080p": 1_000_000, "720p": 500_000}
HAUTEURS = {"1080p": 1080, "720p": 720}


class TelechargementRefuse(Exception):
    """Licence sans droit au téléchargement (403) ; le message dit pourquoi."""


@dataclass(frozen=True)
class Choix:
    qualite: Qualite = "originale"
    sous_titres: SousTitres = "sans"
    langue: str | None = None
    marge: bool = False
    # Version restaurée, livrée à côté de l'original (seulement si elle existe).
    restauree: bool = False


def verifier_droit(licence: Licence) -> None:
    """Licence active et non expirée, sinon une raison claire."""
    if licence.statut == "suspendue":
        raise TelechargementRefuse(
            "Cette licence est suspendue : une personne filmée a demandé le retrait de la "
            "séquence. L'équipe Eterna examine la demande."
        )
    if licence.statut == "expiree":
        raise TelechargementRefuse(
            "Cette licence a expiré. Une licence éducation se renouvelle depuis Mon espace."
        )
    if licence.statut != "active":
        raise TelechargementRefuse(
            "Cette licence n'est pas encore active : paiement ou justificatif en attente."
        )
    if licence.fin is not None and licence.fin < maintenant_utc():
        raise TelechargementRefuse("Cette licence a expiré.")


def bornes(
    sequence: Sequence,
    duree_archive: float | None,
    marge: bool,
    visibles: list[tuple[float, float]] | None = None,
) -> tuple[float, float]:
    """Début et fin du fichier, avec 5 s de marge de chaque côté si demandé.

    Règles 1 et 10 : avec `visibles` (plages des séquences publiées et visibles de la
    même archive), la marge ne déborde jamais sur une séquence bloquée, retirée ou
    supprimée : elle s'arrête là où plus aucune séquence visible ne couvre le temps.
    """
    debut, fin = sequence.debut_s, sequence.fin_s
    if not marge:
        return debut, fin
    limite_debut = max(0.0, debut - MARGE_S)
    limite_fin = min(duree_archive or fin + MARGE_S, fin + MARGE_S)
    if visibles is None:
        return limite_debut, limite_fin
    eps = 1e-3
    while debut > limite_debut:
        avant = [a for a, b in visibles if a < debut - eps and b >= debut - eps]
        if not avant:
            break
        debut = max(min(avant), limite_debut)
    while fin < limite_fin:
        apres = [b for a, b in visibles if b > fin + eps and a <= fin + eps]
        if not apres:
            break
        fin = min(max(apres), limite_fin)
    return debut, fin


def plages_visibles(db: Session, archive_id: uuid.UUID) -> list[tuple[float, float]]:
    """Plages (début, fin) des séquences visibles de l'archive (vue `sequences_visibles`)."""
    lignes = db.execute(
        text(
            "SELECT debut_s, fin_s FROM sequences_visibles WHERE archive_id = :archive"
        ),
        {"archive": archive_id},
    )
    return [(float(a), float(b)) for a, b in lignes]


def _depot(db: Session, archive: Archive) -> dict:
    """Détails de la ligne de journal du dépôt (P-01) : taille, hauteur de l'image."""
    ligne = db.scalar(
        select(Journal).where(
            Journal.action == "archive.depot", Journal.objet_id == str(archive.id)
        )
    )
    return (ligne.details or {}) if ligne else {}


def _taille_originale(db: Session, archive: Archive) -> int | None:
    taille = _depot(db, archive).get("taille_octets")
    return int(taille) if taille else None


def hauteur_originale(db: Session, archive: Archive) -> int | None:
    """Hauteur de l'image de l'original (px), si le dépôt l'a enregistrée."""
    hauteur = _depot(db, archive).get("hauteur_px")
    return int(hauteur) if hauteur else None


def qualites_proposees(hauteur: int | None) -> list[str]:
    """Qualités réduites qu'on peut honnêtement proposer.

    Jamais au-dessus de l'original : agrandir une image en 360p et l'appeler « HD 1080p »
    ajouterait des pixels qui n'existent pas. Hauteur inconnue (dépôt ancien) : on
    les propose, et ffmpeg refusera de toute façon d'agrandir (`commande_ffmpeg`).
    """
    return [q for q, h in HAUTEURS.items() if hauteur is None or h < hauteur]


def options(db: Session, licence: Licence) -> dict:
    """Qualités (taille estimée), sous-titres et langues, durée, version restaurée."""
    sequence = db.get(Sequence, licence.sequence_id)
    archive = db.get(Archive, sequence.archive_id)
    duree = sequence.fin_s - sequence.debut_s
    taille = _taille_originale(db, archive)
    proportion = duree / archive.duree_s if archive.duree_s else None
    # Débit réel de l'original : une version réduite n'en a jamais plus.
    debit_original = taille / archive.duree_s if taille and archive.duree_s else None
    langues = sorted(
        set(
            db.scalars(
                select(SousTitre.langue).where(
                    SousTitre.sequence_id == sequence.id, SousTitre.relu.is_(True)
                )
            )
        )
    )
    return {
        "sequence_titre": sequence.titre,
        "duree_s": duree,
        "qualites": [
            {
                "qualite": "originale",
                "libelle": "Originale",
                "taille_estimee_octets": int(taille * proportion)
                if taille and proportion
                else None,
            },
            *(
                {
                    "qualite": q,
                    "libelle": "HD 1080p" if q == "1080p" else "Web 720p",
                    "taille_estimee_octets": int(
                        min(DEBITS_OCTETS_PAR_S[q], debit_original or float("inf"))
                        * duree
                    ),
                }
                for q in qualites_proposees(hauteur_originale(db, archive))
            ),
        ],
        # Seuls les sous-titres relus par l'archiveur sont livrés (règle 6).
        "sous_titres": {"langues": langues, "modes": ["incrustes", "fichier", "sans"]},
        "marge_s": MARGE_S,
        # Seulement si l'archiveur l'a demandée au dépôt (C3) et qu'elle a été produite.
        "restauration_disponible": bool(archive.cle_restauree),
        "traitements_restauration": archive.traitements_restauration or [],
    }


def srt(lignes: list[SousTitre], debut: float, fin: float) -> str:
    """Sous-titres au format SRT, recalés sur le début du fichier découpé."""

    def horo(s: float) -> str:
        ms = max(0, round(s * 1000))
        h, ms = divmod(ms, 3_600_000)
        m, ms = divmod(ms, 60_000)
        sec, ms = divmod(ms, 1000)
        return f"{h:02d}:{m:02d}:{sec:02d},{ms:03d}"

    blocs, n = [], 0
    for ligne in lignes:
        if ligne.fin_s <= debut or ligne.debut_s >= fin:
            continue
        n += 1
        blocs.append(
            f"{n}\n{horo(ligne.debut_s - debut)} --> {horo(ligne.fin_s - debut)}\n"
            f"{ligne.texte.strip()}\n"
        )
    return "\n".join(blocs)


def commande_ffmpeg(
    source: Path,
    sortie: Path,
    debut: float,
    fin: float,
    qualite: Qualite,
    fichier_srt: Path | None,
) -> list[str]:
    """Découpe sans ré-encoder quand c'est possible ; ré-encode pour changer la taille ou incruster."""
    commande = [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-ss",
        f"{debut:.3f}",
        "-to",
        f"{fin:.3f}",
        "-protocol_whitelist",
        "file",
        "-i",
        str(source),
    ]
    filtres = []
    if qualite in HAUTEURS:
        # Réduit si besoin, n'agrandit jamais : une source plus petite garde sa taille.
        filtres.append(f"scale=-2:'min(ih,{HAUTEURS[qualite]})'")
    if fichier_srt is not None:
        filtres.append(f"subtitles={fichier_srt.as_posix()}")
    if filtres:
        commande += [
            "-vf",
            ",".join(filtres),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "20",
            "-c:a",
            "aac",
        ]
    else:
        commande += ["-c", "copy"]
    return [*commande, str(sortie)]


def produire(db: Session, licence_id: uuid.UUID, choix: Choix, dossier: Path) -> dict:
    """Fichier de la séquence (et .srt si demandé) dans `derives/`. Renvoie leurs clés."""
    licence = db.get(Licence, licence_id)
    verifier_droit(licence)
    sequence = db.get(Sequence, licence.sequence_id)
    archive = db.get(Archive, sequence.archive_id)
    debut, fin = bornes(
        sequence,
        archive.duree_s,
        choix.marge,
        plages_visibles(db, archive.id) if choix.marge else None,
    )

    # Copie locale de l'original : l'original lui-même n'est jamais touché (règle 2).
    source = stockage.telecharger(
        archive.cle_original, dossier / ("original" + Path(archive.cle_original).suffix)
    )
    lignes = []
    if choix.sous_titres != "sans" and choix.langue:
        lignes = list(
            db.scalars(
                select(SousTitre)
                .where(
                    SousTitre.sequence_id == sequence.id,
                    SousTitre.langue == choix.langue,
                    SousTitre.relu.is_(True),
                )
                .order_by(SousTitre.debut_s)
            )
        )
    fichier_srt = None
    if lignes:
        fichier_srt = dossier / "sous-titres.srt"
        fichier_srt.write_text(srt(lignes, debut, fin), encoding="utf-8")

    sortie = dossier / f"sequence-{sequence.numero}.mp4"
    incruster = fichier_srt if choix.sous_titres == "incrustes" else None
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg est introuvable sur le serveur.")
    subprocess.run(
        commande_ffmpeg(source, sortie, debut, fin, choix.qualite, incruster),
        check=True,
    )

    prefixe = f"telechargements/{licence.id}/{uuid.uuid4()}"
    cles = {"video": stockage.deposer_derive(sortie, f"{prefixe}/{sortie.name}")}
    if choix.restauree and archive.cle_restauree:
        # À côté de l'original, jamais à sa place ; marquée dans son nom (règle 2).
        restauree = stockage.telecharger(
            archive.cle_restauree, dossier / "restauree.mp4"
        )
        sortie_restauree = dossier / f"sequence-{sequence.numero}-restauree-IA.mp4"
        subprocess.run(
            commande_ffmpeg(
                restauree, sortie_restauree, debut, fin, choix.qualite, incruster
            ),
            check=True,
        )
        cles["restauree"] = stockage.deposer_derive(
            sortie_restauree, f"{prefixe}/{sortie_restauree.name}"
        )
    if fichier_srt is not None and choix.sous_titres == "fichier":
        cles["srt"] = stockage.deposer_derive(
            fichier_srt, f"{prefixe}/sous-titres-{choix.langue}.srt"
        )
    return cles
