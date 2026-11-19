"""Restauration de l'image et du son avec FFmpeg (étape « restauration », cochée au dépôt).

Traitements classiques seulement : désentrelacement, débruitage léger, couleurs un peu
ravivées, son débruité et remis à un volume constant. Aucun outil génératif : on ne
fabrique aucun détail (règle 7).
Règle 2 : l'original n'est jamais modifié. La version restaurée est une couche à part
(`derives/restaurations/…`), avec la liste des traitements appliqués, marquée
« restaurée » partout où elle apparaît, et livrée seulement si l'archiveur l'a demandée.
"""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path

from app.models import Archive
from app.services import journal, stockage
from sqlalchemy.orm import Session

# (filtre FFmpeg, ce qu'il fait, en clair) : la liste est enregistrée avec la copie.
FILTRES_IMAGE = [
    (
        "yadif=mode=send_frame:deint=interlaced",
        "désentrelacement (seulement si la vidéo est entrelacée)",
    ),
    ("hqdn3d=1.5:1.5:6:6", "débruitage léger de l'image"),
    ("eq=contrast=1.04:saturation=1.06", "contraste et couleurs légèrement ravivés"),
]
FILTRES_SON = [
    ("afftdn=nf=-25", "réduction du souffle"),
    ("loudnorm=I=-16:TP=-1.5:LRA=11", "volume rendu constant"),
]


def traitements() -> list[str]:
    return [libelle for _, libelle in FILTRES_IMAGE + FILTRES_SON]


def commande(source: Path, sortie: Path) -> list[str]:
    return [
        "ffmpeg",
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-protocol_whitelist",
        "file",
        "-i",
        str(source),
        "-vf",
        ",".join(f for f, _ in FILTRES_IMAGE),
        "-af",
        ",".join(f for f, _ in FILTRES_SON),
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        str(sortie),
    ]


def restaurer_archive(
    db: Session, archive: Archive, original: Path, dossier: Path
) -> str:
    """Produit la version restaurée à partir de la copie vérifiée ; renvoie sa clé."""
    if shutil.which("ffmpeg") is None:
        raise RuntimeError("ffmpeg est introuvable sur le worker.")
    sortie = dossier / "restauree.mp4"
    subprocess.run(commande(original, sortie), check=True, timeout=6 * 3600)
    cle = stockage.deposer_derive(sortie, f"restaurations/{archive.id}/restauree.mp4")
    archive.cle_restauree = cle
    archive.traitements_restauration = traitements()
    journal.ecrire(
        db,
        acteur="ia",
        action="restauration",
        objet=archive,
        details={"traitements": traitements(), "original_modifie": False},
    )
    return cle
