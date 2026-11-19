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
        for donnees in COMPTES_DEMO:
            existant = db.scalar(
                select(Utilisateur).where(Utilisateur.email == donnees["email"])
            )
            if existant:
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
