"""Remplace dans `.env` les secrets absents ou d'exemple par des valeurs au hasard (PX-12).

    python3 scripts/securiser_env.py            # montre ce qui changerait
    python3 scripts/securiser_env.py --appliquer

Ne touche pas à un secret déjà choisi, n'affiche aucune valeur, garde une copie de
l'ancien fichier (droits 600, ignorée par git). Pour appliquer aux conteneurs, suivre
docs/securite.md, « Changer les secrets ».
"""

from __future__ import annotations

import argparse
import os
import re
import secrets
import sys
from datetime import UTC, datetime
from pathlib import Path

ENV = Path(__file__).resolve().parents[1] / ".env"


def lire(texte: str) -> dict[str, str]:
    valeurs = {}
    for ligne in texte.splitlines():
        if "=" in ligne and not ligne.lstrip().startswith("#"):
            cle, valeur = ligne.split("=", 1)
            valeurs[cle.strip()] = valeur.strip()
    return valeurs


def nouveaux_secrets(valeurs: dict[str, str]) -> dict[str, str]:
    """Seulement ce qui est absent ou vaut une valeur d'exemple."""
    changements: dict[str, str] = {}
    cle = valeurs.get("SECRET_KEY", "")
    if len(cle) < 32 or cle.startswith("generez-"):
        changements["SECRET_KEY"] = secrets.token_hex(32)

    ancien = valeurs.get("POSTGRES_PASSWORD", "")
    if not ancien or ancien.startswith("changez-moi"):
        nouveau = secrets.token_hex(24)
        changements["POSTGRES_PASSWORD"] = nouveau
        changements["DATABASE_URL"] = re.sub(
            r"(://[^:/@]+:)[^@]*@",
            lambda m: f"{m.group(1)}{nouveau}@",
            valeurs.get("DATABASE_URL", "")
            or "postgresql+psycopg://eterna:x@db:5432/eterna",
        )

    minio = valeurs.get("MINIO_ROOT_PASSWORD", "")
    if not minio or minio.startswith("changez-moi"):
        changements["MINIO_ROOT_PASSWORD"] = secrets.token_hex(24)
    if not valeurs.get("MINIO_LECTURE_USER"):
        changements["MINIO_LECTURE_USER"] = "eterna-lecture"
    if not valeurs.get("MINIO_LECTURE_PASSWORD"):
        changements["MINIO_LECTURE_PASSWORD"] = secrets.token_hex(20)

    if not valeurs.get("REDIS_PASSWORD"):
        redis = secrets.token_hex(24)
        changements["REDIS_PASSWORD"] = redis
        url = valeurs.get("REDIS_URL") or "redis://redis:6379/0"
        changements["REDIS_URL"] = re.sub(
            r"^redis://(?:[^@/]*@)?", f"redis://:{redis}@", url
        )
    return changements


def appliquer(texte: str, changements: dict[str, str]) -> str:
    restants = dict(changements)
    lignes = []
    for ligne in texte.splitlines():
        cle = ligne.split("=", 1)[0].strip()
        if "=" in ligne and cle in changements:
            lignes.append(f"{cle}={changements[cle]}")
            restants.pop(cle, None)
        else:
            lignes.append(ligne)
    lignes += [f"{cle}={valeur}" for cle, valeur in restants.items()]
    return "\n".join(lignes) + "\n"


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Secrets de .env, au hasard.")
    p.add_argument("--appliquer", action="store_true")
    p.add_argument("--fichier", type=Path, default=ENV)
    args = p.parse_args(argv)
    if not args.fichier.exists():
        print(f"{args.fichier} introuvable : cp .env.example .env", file=sys.stderr)
        return 2
    texte = args.fichier.read_text(encoding="utf-8")
    changements = nouveaux_secrets(lire(texte))
    if not changements:
        print("Tous les secrets sont déjà choisis : rien à faire.")
        return 0
    print("À changer : " + ", ".join(changements))
    if not args.appliquer:
        print("Rien n'est écrit. Relancez avec --appliquer.")
        return 0
    horodatage = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    copie = args.fichier.with_name(f"{args.fichier.name}.avant-{horodatage}")
    descripteur = os.open(copie, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descripteur, "w", encoding="utf-8") as f:
        f.write(texte)
    args.fichier.write_text(appliquer(texte, changements), encoding="utf-8")
    args.fichier.chmod(0o600)
    print(
        f"Écrit. Ancienne version : {copie.name}. Voir docs/securite.md pour appliquer."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
