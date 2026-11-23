"""Premier « Continuer avec Google » sur un compte déjà créé (PX-01, PX-12).

L'inscription par mot de passe ne vérifie pas l'adresse : n'importe qui peut créer un
compte au nom d'une autre personne et attendre qu'elle s'y connecte avec Google. Google,
lui, prouve l'adresse. Au premier rattachement d'un tel compte, tout ce qu'un inconnu
aurait pu y laisser pour revenir est retiré : mot de passe, sessions, liens de
réinitialisation, RIB. La personne choisit un mot de passe avec « Mot de passe oublié ».

Les comptes créés par Google, déjà rattachés ou créés par l'équipe (seed) ne changent pas.
"""

import secrets

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.security import hacher_mot_de_passe
from app.models import JetonReinitialisation, Journal, Utilisateur
from app.models import Session as SessionModel
from app.models.base import maintenant_utc
from app.services import journal


def securiser_premier_rattachement(db: Session, utilisateur: Utilisateur) -> bool:
    """Vrai si le compte vient d'être sécurisé. Ne commite pas."""
    lignes = db.execute(
        select(Journal.action, Journal.details).where(
            Journal.acteur == str(utilisateur.id),
            Journal.action.in_(("compte.inscription", "connexion.google")),
        )
    ).all()
    inscrit_par_mot_de_passe = any(
        action == "compte.inscription" and details.get("via") != "google"
        for action, details in lignes
    )
    if not inscrit_par_mot_de_passe or any(a == "connexion.google" for a, _ in lignes):
        return False
    utilisateur.mot_de_passe_hash = hacher_mot_de_passe(secrets.token_urlsafe(32))
    rib_efface = bool(utilisateur.rib)
    utilisateur.rib = None
    db.execute(
        delete(SessionModel).where(SessionModel.utilisateur_id == utilisateur.id)
    )
    db.execute(
        update(JetonReinitialisation)
        .where(
            JetonReinitialisation.utilisateur_id == utilisateur.id,
            JetonReinitialisation.utilise_le.is_(None),
        )
        .values(utilise_le=maintenant_utc())
    )
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="compte.rattache_google",
        objet=utilisateur,
        details={"mot_de_passe_annule": True, "rib_efface": rib_efface},
    )
    return True
