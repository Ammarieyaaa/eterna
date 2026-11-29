"""Charge les archives de démonstration dans Eterna (CD-03).

Lit un dossier HORS du dépôt (par défaut ~/eterna-demo/) qui contient les vidéos et un
fichier `demo.json`, se connecte avec le compte archiveur de démonstration, envoie
chaque archive à `POST /archives`, puis suit sa préparation jusqu'au bout.

Règles :
- seuls les enregistrements faits avec l'ACCORD ÉCRIT des intervenants sont chargés :
  le script refuse tout le lot si une entrée n'a pas `"accord_ecrit": true` ;
- aucune vidéo, aucun audio n'entre dans le dépôt : le dossier doit être en dehors ;
- règle 9 : le script ne signe RIEN. Un membre de l'équipe vérifie et signe chaque
  archive dans l'interface (C5 à C10), comme le ferait un vrai archiveur.

Format de demo.json :

    {
      "archives": [
        {
          "fichier": "documentaliste-en-chef.mp4",
          "titre": "Entretien avec un documentaliste en chef",
          "annee": 2026,
          "lieu": "Tunis, Tunisie",
          "langues": ["derja", "fr"],
          "description": "Entretien sur les archives audiovisuelles tunisiennes.",
          "intervenant": "Un documentaliste en chef",
          "accord_ecrit": true,
          "options": {"sous_titres": true, "langues_sous_titres": ["fr", "en"]}
        }
      ]
    }

Exemple :
    DEMO_MOT_DE_PASSE=… python3 scripts/charger_demo.py --url http://localhost:8000
    python3 scripts/charger_demo.py --verifier   # contrôle demo.json, n'envoie rien

Bibliothèque standard uniquement : le script tourne sur la VM sans rien installer.
"""

from __future__ import annotations

import argparse
import http.cookiejar
import json
import mimetypes
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass, field
from pathlib import Path

RACINE_DEPOT = Path(__file__).resolve().parents[1]
FORMATS = {".mp4", ".mov", ".mkv", ".avi", ".webm", ".mp3", ".wav", ".m4a"}
OPTIONS_PAR_DEFAUT = {
    "sequences": True,
    "sous_titres": True,
    "langues_sous_titres": ["fr", "en"],
    "titres": True,
    "prix": True,
    "restauration": False,
}
ETATS_FINAUX = {"a_verifier", "publiee"}


class LotRefuse(Exception):
    """demo.json ou dossier invalide : rien n'est envoyé."""


@dataclass
class Entree:
    fichier: Path
    titre: str
    intervenant: str
    annee: int | None = None
    lieu: str | None = None
    langues: list[str] = field(default_factory=list)
    description: str | None = None
    options: dict = field(default_factory=dict)


# --- Lecture et contrôle du lot ---------------------------------------------------------


def _hors_du_depot(dossier: Path) -> bool:
    try:
        dossier.resolve().relative_to(RACINE_DEPOT)
    except ValueError:
        return True
    return False


def lire_lot(dossier: Path) -> list[Entree]:
    """Lit et contrôle demo.json. Refuse tout le lot à la moindre entrée invalide."""
    if not _hors_du_depot(dossier):
        raise LotRefuse(
            f"{dossier} est dans le dépôt : les vidéos de démo doivent rester en dehors."
        )
    chemin = dossier / "demo.json"
    if not chemin.is_file():
        raise LotRefuse(f"Fichier introuvable : {chemin}")
    try:
        donnees = json.loads(chemin.read_text(encoding="utf-8"))
    except ValueError as erreur:
        raise LotRefuse(f"demo.json illisible : {erreur}") from None

    archives = donnees.get("archives") if isinstance(donnees, dict) else None
    if not isinstance(archives, list) or not archives:
        raise LotRefuse("demo.json doit contenir une liste « archives » non vide.")

    erreurs: list[str] = []
    entrees: list[Entree] = []
    titres: set[str] = set()
    for i, a in enumerate(archives, start=1):
        nom = a.get("titre") or f"entrée {i}"
        # Accord écrit obligatoire : une valeur « vraie » ne suffit pas, il faut true.
        if a.get("accord_ecrit") is not True:
            erreurs.append(f"« {nom} » : pas d'accord écrit de l'intervenant.")
        if not str(a.get("intervenant") or "").strip():
            erreurs.append(f"« {nom} » : intervenant non indiqué.")
        if not str(a.get("titre") or "").strip():
            erreurs.append(f"Entrée {i} : titre manquant.")
        elif a["titre"] in titres:
            erreurs.append(f"« {nom} » : titre en double.")
        titres.add(a.get("titre"))
        fichier = (dossier / str(a.get("fichier") or "")).resolve()
        if fichier.parent != dossier.resolve():
            erreurs.append(
                f"« {nom} » : le fichier doit être directement dans {dossier}."
            )
        elif not fichier.is_file():
            erreurs.append(f"« {nom} » : fichier introuvable ({fichier.name}).")
        elif fichier.suffix.lower() not in FORMATS:
            erreurs.append(f"« {nom} » : format non accepté ({fichier.suffix}).")
        if erreurs:
            continue
        entrees.append(
            Entree(
                fichier=fichier,
                titre=a["titre"].strip(),
                intervenant=a["intervenant"].strip(),
                annee=a.get("annee"),
                lieu=a.get("lieu"),
                langues=list(a.get("langues") or []),
                description=a.get("description"),
                options={**OPTIONS_PAR_DEFAUT, **(a.get("options") or {})},
            )
        )
    if erreurs:
        raise LotRefuse("Lot refusé, rien n'a été envoyé :\n- " + "\n- ".join(erreurs))
    return entrees


# --- API ----------------------------------------------------------------------------------


class Api:
    """Petit client HTTP : cookie de session gardé entre les appels."""

    def __init__(self, url: str) -> None:
        self.url = url.rstrip("/")
        self.ouvreur = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
        )

    def _appel(self, methode: str, chemin: str, corps=None, entetes=None):
        requete = urllib.request.Request(
            self.url + chemin, data=corps, method=methode, headers=entetes or {}
        )
        try:
            with self.ouvreur.open(requete, timeout=600) as reponse:
                texte = reponse.read().decode("utf-8")
        except urllib.error.HTTPError as erreur:
            detail = erreur.read().decode("utf-8", "replace")[:300]
            raise RuntimeError(
                f"{methode} {chemin} → {erreur.code} : {detail}"
            ) from None
        return json.loads(texte) if texte else None

    def json(self, methode: str, chemin: str, donnees=None):
        corps = None if donnees is None else json.dumps(donnees).encode("utf-8")
        return self._appel(methode, chemin, corps, {"Content-Type": "application/json"})

    def multipart(self, chemin: str, champs: dict[str, str], fichier: Path):
        frontiere = f"eterna-{uuid.uuid4().hex}"
        morceaux: list[bytes] = []
        for nom, valeur in champs.items():
            morceaux.append(
                f'--{frontiere}\r\nContent-Disposition: form-data; name="{nom}"'
                f"\r\n\r\n{valeur}\r\n".encode()
            )
        type_mime = mimetypes.guess_type(fichier.name)[0] or "application/octet-stream"
        morceaux.append(
            f'--{frontiere}\r\nContent-Disposition: form-data; name="fichier"; '
            f'filename="{fichier.name}"\r\nContent-Type: {type_mime}\r\n\r\n'.encode()
        )
        morceaux.append(fichier.read_bytes())
        morceaux.append(f"\r\n--{frontiere}--\r\n".encode())
        return self._appel(
            "POST",
            chemin,
            b"".join(morceaux),
            {"Content-Type": f"multipart/form-data; boundary={frontiere}"},
        )


def champs_depot(e: Entree) -> dict[str, str]:
    """Le formulaire de dépôt (C3), rempli depuis demo.json."""
    description = (e.description or "").strip()
    mention = f"Enregistré avec l'accord écrit de l'intervenant ({e.intervenant})."
    champs = {
        "titre": e.titre,
        "langues": ", ".join(e.langues),
        "description": f"{description} {mention}".strip(),
        "options": json.dumps(e.options, ensure_ascii=False),
        "droits_detenus": "true",
        "accord_personnes": "true",
        "conditions_acceptees": "true",
    }
    if e.annee:
        champs["annee"] = str(e.annee)
    if e.lieu:
        champs["lieu"] = e.lieu
    return champs


def suivre(api: Api, archive_id: str, delai_max_s: int, pas_s: float = 5.0) -> dict:
    """Suit la préparation jusqu'à « à vérifier », un échec ou le délai."""
    debut = time.monotonic()
    dernier = None
    while True:
        etat = api.json("GET", f"/archives/{archive_id}/preparation")
        resume = f"  {etat['progression']:>3} % — " + ", ".join(
            f"{e['etape']}:{e['statut']}" for e in etat["etapes"]
        )
        if resume != dernier:
            print(resume, flush=True)
            dernier = resume
        if etat["statut_archive"] in ETATS_FINAUX:
            return etat
        if any(e["statut"] == "echouee" for e in etat["etapes"]):
            return etat
        if time.monotonic() - debut > delai_max_s:
            raise TimeoutError(f"Préparation toujours en cours après {delai_max_s} s.")
        time.sleep(pas_s)


def charger(
    entrees: list[Entree], api: Api, email: str, mot_de_passe: str, delai_max_s: int
) -> int:
    """Envoie les archives qui ne sont pas déjà déposées. Renvoie le nombre d'échecs."""
    api.json(
        "POST", "/comptes/connexion", {"email": email, "mot_de_passe": mot_de_passe}
    )
    deja = {a["titre"]: a for a in api.json("GET", "/archives")}
    echecs = 0
    for e in entrees:
        print(f"\n« {e.titre} » ({e.intervenant})")
        if e.titre in deja:
            archive = deja[e.titre]
            print(
                f"  déjà déposée (statut : {archive['statut']}), pas de nouvel envoi."
            )
        else:
            archive = api.multipart("/archives", champs_depot(e), e.fichier)
            print(f"  déposée : empreinte {archive['empreinte_sha256'][:12]}…")
        etat = suivre(api, archive["id"], delai_max_s)
        if etat["statut_archive"] in ETATS_FINAUX:
            print(f"  prête : {etat['statut_archive']}.")
        else:
            echecs += 1
            for etape in etat["etapes"]:
                if etape["statut"] == "echouee":
                    print(f"  ÉCHEC {etape['libelle']} : {etape['message']}")
    return echecs


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Charge les archives de démo (accord écrit obligatoire)."
    )
    parser.add_argument(
        "--dossier",
        type=Path,
        default=Path.home() / "eterna-demo",
        help="dossier hors du dépôt avec les vidéos et demo.json (~/eterna-demo)",
    )
    parser.add_argument(
        "--url",
        default="http://localhost:8000",
        help="adresse de l'API (sur la VM : http://localhost:8000)",
    )
    parser.add_argument(
        "--email",
        default=os.environ.get("DEMO_ARCHIVEUR_EMAIL", "amel.haddad@exemple.org"),
        help="compte archiveur de démo (ou DEMO_ARCHIVEUR_EMAIL)",
    )
    parser.add_argument(
        "--delai", type=int, default=3600, help="attente maximale par archive (s)"
    )
    parser.add_argument(
        "--verifier",
        action="store_true",
        help="contrôle seulement demo.json et les fichiers, n'envoie rien",
    )
    args = parser.parse_args(argv)

    try:
        entrees = lire_lot(args.dossier)
    except LotRefuse as erreur:
        print(erreur, file=sys.stderr)
        return 2
    print(f"{len(entrees)} archive(s) avec accord écrit dans {args.dossier}.")
    if args.verifier:
        for e in entrees:
            print(f"  - {e.titre} ({e.intervenant}) : {e.fichier.name}")
        return 0

    mot_de_passe = os.environ.get("DEMO_MOT_DE_PASSE")
    if not mot_de_passe:
        print("DEMO_MOT_DE_PASSE n'est pas défini.", file=sys.stderr)
        return 2
    echecs = charger(entrees, Api(args.url), args.email, mot_de_passe, args.delai)
    print(
        "\nÉtape suivante (règle 9) : connectez-vous comme archiveur dans l'interface, "
        "vérifiez et signez chaque archive (Mes archives → Vérifier)."
    )
    return 1 if echecs else 0


if __name__ == "__main__":
    sys.exit(main())
