"""Comptes de démonstration : Nadia Benali, Amel Haddad, Ines.

Usage :
    python -m app.seed

Le mot de passe de Nadia et d'Amel est lu dans `DEMO_MOT_DE_PASSE`. Celui d'Ines
(équipe Eterna) est **différent** : `DEMO_MOT_DE_PASSE_EQUIPE`, ou, s'il manque, un mot
de passe tiré au hasard et affiché une seule fois. Donner le mot de passe de démo au jury
ne donne donc jamais accès à l'espace de l'équipe. Aucun mot de passe n'est écrit dans
le code.
"""

import os
import secrets
import sys

from sqlalchemy import select

from app.core.db import SessionLocal
from app.core.security import hacher_mot_de_passe
from app.models.comptes import Utilisateur

COMPTES_DEMO = [
    {
        "nom": "Nadia Benali",
        "email": "nadia.benali@exemple.org",
        "role": "createur",
        "organisation": None,
        "telephone": None,
    },
    {
        "nom": "Amel Haddad",
        "email": "amel.haddad@exemple.org",
        "role": "archiveur",
        "organisation": "Fonds Mémoire du Sud",
        "telephone": "+216 71 000 000",
    },
    {
        "nom": "Ines",
        "email": "ines@exemple.org",
        "role": "admin",
        "organisation": "Équipe Eterna",
        # A4 : le code de sécurité de l'équipe part sur ce numéro (simulé en démo).
        "telephone": "+216 71 000 117",
    },
]


def adresse_demo(adresse: str, base: str | None) -> str:
    """Adresse réelle d'un compte de démo, pour recevoir les codes par e-mail (A6).

    Avec `DEMO_EMAIL_BASE=eterna.demo@gmail.com`, « nadia.benali@exemple.org » devient
    « eterna.demo+nadia.benali@gmail.com » : tous les codes arrivent dans la même boîte.
    Sans base, l'adresse fictive est gardée. `DEMO_EMAILS` (voir `adresses_par_role`)
    passe avant la base.
    """
    if not base or "@" not in base:
        return adresse
    local, _, domaine = base.strip().partition("@")
    return f"{local}+{adresse.split('@')[0]}@{domaine}".lower()


def adresses_par_role(valeur: str | None) -> dict[str, str]:
    """Lit `DEMO_EMAILS=createur=a@x.org,archiveur=b@y.org,admin=c@z.org` (A6).

    Une adresse précise par compte de démo, pour qu'il reçoive ses codes dans une vraie
    boîte. Ces adresses restent dans `.env`, jamais dans le dépôt.
    """
    adresses: dict[str, str] = {}
    for morceau in (valeur or "").split(","):
        role, _, adresse = morceau.partition("=")
        role, adresse = role.strip(), adresse.strip().lower()
        if role in {"createur", "archiveur", "admin"} and "@" in adresse:
            adresses[role] = adresse
    return adresses


def seed() -> list[Utilisateur]:
    """Crée ou met à jour les comptes de démonstration."""
    mot_de_passe = os.environ.get("DEMO_MOT_DE_PASSE")
    if not mot_de_passe:
        print(
            "Erreur : la variable d'environnement DEMO_MOT_DE_PASSE n'est pas définie.",
            file=sys.stderr,
        )
        sys.exit(1)

    mot_de_passe_equipe = os.environ.get("DEMO_MOT_DE_PASSE_EQUIPE") or ""
    if mot_de_passe_equipe == mot_de_passe:
        print(
            "Erreur : DEMO_MOT_DE_PASSE_EQUIPE doit être différent de DEMO_MOT_DE_PASSE.",
            file=sys.stderr,
        )
        sys.exit(1)
    if not mot_de_passe_equipe:
        mot_de_passe_equipe = secrets.token_urlsafe(12)
        print(
            "Mot de passe d'Ines (équipe), tiré au hasard, à noter maintenant : "
            f"{mot_de_passe_equipe}"
        )

    hash_mdp = hacher_mot_de_passe(mot_de_passe)
    hash_equipe = hacher_mot_de_passe(mot_de_passe_equipe)
    resultats: list[Utilisateur] = []

    with SessionLocal() as db:
        base = os.environ.get("DEMO_EMAIL_BASE") or None
        precises = adresses_par_role(os.environ.get("DEMO_EMAILS"))
        for modele in COMPTES_DEMO:
            adresse = precises.get(modele["role"]) or adresse_demo(
                modele["email"], base
            )
            donnees = modele | {"email": adresse}
            # On retrouve le compte sous son adresse actuelle ou sous l'adresse fictive :
            # ses archives et ses licences restent les siennes.
            existant = db.scalar(
                select(Utilisateur).where(
                    Utilisateur.email.in_({donnees["email"], modele["email"]})
                )
            )
            if existant:
                existant.email = donnees["email"]
                existant.nom = donnees["nom"]
                existant.role = donnees["role"]
                existant.organisation = donnees["organisation"]
                existant.telephone = donnees["telephone"]
                existant.mot_de_passe_hash = (
                    hash_equipe if donnees["role"] == "admin" else hash_mdp
                )
                resultats.append(existant)
                print(f"Compte mis à jour : {donnees['email']} ({donnees['role']})")
            else:
                nouveau = Utilisateur(
                    nom=donnees["nom"],
                    email=donnees["email"],
                    role=donnees["role"],
                    organisation=donnees["organisation"],
                    telephone=donnees["telephone"],
                    mot_de_passe_hash=(
                        hash_equipe if donnees["role"] == "admin" else hash_mdp
                    ),
                )
                db.add(nouveau)
                resultats.append(nouveau)
                print(f"Compte créé : {donnees['email']} ({donnees['role']})")
        db.commit()

    print("Comptes de démonstration configurés avec succès.")
    return resultats


if __name__ == "__main__":
    seed()
