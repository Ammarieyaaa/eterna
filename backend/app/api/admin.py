"""Routes de l'équipe Eterna (P-13) : réservées au rôle admin.

D1 résumé, D2 demandes de licence éducation, D4 retraits et signalements, D6 journal.
Règle 12 : chaque décision ajoute une ligne au journal (qui, quand, quoi, motif) ;
rien n'y est jamais modifié. Les e-mails et remboursements sont simulés en démo.
"""

import uuid
from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.security import exiger_role
from app.models import Archive, Journal, Licence, MessageContact, Sequence, Utilisateur
from app.models.base import maintenant_utc
from app.models.licences import DemandeEducation
from app.models.signalements import DemandeRetrait, Signalement
from app.services import journal, retraits, stockage
from app.services import licences as svc_licences

router = APIRouter(prefix="/admin", tags=["admin"])

Admin = Annotated[Utilisateur, Depends(exiger_role("admin"))]
Base = Annotated[Session, Depends(get_db)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _titre(db: Session, sequence_id: uuid.UUID) -> str | None:
    sequence = db.get(Sequence, sequence_id)
    return sequence.titre if sequence else None


# --- D1 · Résumé ------------------------------------------------------------------


@router.get("/resume")
def resume(admin: Admin, db: Base) -> dict:
    """Chiffres du mois (dont la part Eterna), ce qui attend une décision, activité récente."""
    debut_mois = maintenant_utc().replace(
        day=1, hour=0, minute=0, second=0, microsecond=0
    )
    payantes = select(Licence).where(
        Licence.statut == "active",
        Licence.prix_millimes > 0,
        Licence.cree_le >= debut_mois,
    )
    lignes = list(db.scalars(payantes))
    recentes = db.scalars(select(Journal).order_by(Journal.id.desc()).limit(8))
    return {
        "licences_du_mois": len(lignes),
        "ventes_du_mois_millimes": sum(lic.prix_millimes for lic in lignes),
        "part_eterna_du_mois_millimes": sum(lic.part_eterna_millimes for lic in lignes),
        "en_attente": {
            "education": db.scalar(
                select(func.count()).where(DemandeEducation.decision == "en_attente")
            ),
            "retraits": db.scalar(
                select(func.count()).where(DemandeRetrait.statut == "a_decider")
            ),
            "signalements": db.scalar(
                select(func.count()).where(Signalement.statut == "ouvert")
            ),
            "messages": db.scalar(
                select(func.count()).where(MessageContact.statut == "nouveau")
            ),
            "archiveurs": db.scalar(
                select(func.count()).where(
                    Utilisateur.role == "archiveur",
                    Utilisateur.statut_verification == "a_verifier",
                )
            ),
        },
        "activite": [
            {
                "horodatage": ligne.horodatage,
                "action": ligne.action,
                "acteur": ligne.acteur,
            }
            for ligne in recentes
        ],
    }


JOURS_GRAPHIQUE = 30


@router.get("/statistiques")
def statistiques(admin: Admin, db: Base) -> dict:
    """Données des graphiques de D1 : licences des 30 derniers jours, usages, catalogue.

    Tout vient de la base ; un jour sans licence vaut zéro (rien n'est extrapolé).
    """
    aujourdhui = maintenant_utc().astimezone(UTC).date()
    premier = aujourdhui - timedelta(days=JOURS_GRAPHIQUE - 1)
    jours = {
        (premier + timedelta(days=i)).isoformat(): {
            "licences": 0,
            "montant_millimes": 0,
        }
        for i in range(JOURS_GRAPHIQUE)
    }
    debut = datetime.combine(premier, datetime.min.time(), tzinfo=UTC)
    for cree_le, prix in db.execute(
        select(Licence.cree_le, Licence.prix_millimes).where(
            Licence.statut == "active", Licence.cree_le >= debut
        )
    ):
        jour = jours.get(cree_le.astimezone(UTC).date().isoformat())
        if jour is not None:
            jour["licences"] += 1
            jour["montant_millimes"] += prix

    def par_statut(colonne) -> dict[str, int]:
        return {
            k: v for k, v in db.execute(select(colonne, func.count()).group_by(colonne))
        }

    langues: Counter[str] = Counter()
    for liste in db.scalars(select(Archive.langues)):
        langues.update(liste or [])
    return {
        "jours": [{"date": date, **valeurs} for date, valeurs in jours.items()],
        "usages": {
            k: v
            for k, v in db.execute(
                select(Licence.usage, func.count())
                .where(Licence.statut == "active")
                .group_by(Licence.usage)
            )
        },
        "sequences": par_statut(Sequence.statut),
        "archives": par_statut(Archive.statut),
        "secondes_archives": float(
            db.scalar(select(func.coalesce(func.sum(Archive.duree_s), 0.0))) or 0.0
        ),
        "langues": [
            {"code": code, "archives": n} for code, n in langues.most_common(6)
        ],
    }


# --- D2 · Demandes de licence éducation --------------------------------------------


def _demande(db: Session, d: DemandeEducation, *, detail: bool = False) -> dict:
    createur = db.get(Utilisateur, d.createur_id)
    resultat = {
        "id": str(d.id),
        "sequence_id": str(d.sequence_id),
        "sequence_titre": _titre(db, d.sequence_id),
        "createur": createur.nom if createur else None,
        "courriel": createur.email if createur else None,
        "etablissement": d.etablissement,
        "statut_personne": d.statut_personne,
        "projet": d.projet,
        "decision": d.decision,
        "motif_refus": d.motif_refus,
        "cree_le": d.cree_le,
        "decide_le": d.decide_le,
        "a_justificatif": bool(d.cle_justificatif),
    }
    if detail:
        # Lien de lecture court (règle : seuls des liens signés sortent du stockage).
        resultat["justificatif"] = stockage.lien_document(d.cle_justificatif)
    return resultat


@router.get("/education")
def demandes_education(
    admin: Admin,
    db: Base,
    decision: Literal["en_attente", "acceptee", "refusee"] | None = None,
) -> list[dict]:
    requete = select(DemandeEducation).order_by(DemandeEducation.cree_le.desc())
    if decision:
        requete = requete.where(DemandeEducation.decision == decision)
    return [_demande(db, d) for d in db.scalars(requete)]


def _demande_ou_404(db: Session, demande_id: uuid.UUID) -> DemandeEducation:
    demande = db.get(DemandeEducation, demande_id)
    if demande is None:
        raise HTTPException(404, "Demande introuvable.")
    return demande


@router.get("/education/{demande_id}")
def demande_education(demande_id: uuid.UUID, admin: Admin, db: Base) -> dict:
    return _demande(db, _demande_ou_404(db, demande_id), detail=True)


class DecisionEducation(Strict):
    decision: Literal["accepter", "refuser"]
    motif: str | None = Field(default=None, max_length=2000)


@router.post("/education/{demande_id}/decision")
def decider_education(
    demande_id: uuid.UUID, corps: DecisionEducation, admin: Admin, db: Base
) -> dict:
    """Accepter crée la licence éducation (gratuite, visible dans Mon espace) ; refuser exige un motif."""
    demande = _demande_ou_404(db, demande_id)
    db.refresh(demande, with_for_update=True)
    if demande.decision != "en_attente":
        raise HTTPException(409, "Cette demande a déjà été décidée.")
    motif = (corps.motif or "").strip() or None
    if corps.decision == "refuser" and not motif:
        raise HTTPException(422, "Un refus doit être motivé : écrivez la raison.")

    licence_id = None
    if corps.decision == "accepter":
        createur = db.get(Utilisateur, demande.createur_id)
        try:
            licence = svc_licences.creer_licence(
                db, createur, demande.sequence_id, "education", True, valider=False
            )
        except LookupError:
            raise HTTPException(
                409,
                "La séquence n'est plus disponible : la licence ne peut pas être accordée.",
            ) from None
        except svc_licences.EducationFermee as exc:
            raise HTTPException(409, str(exc)) from None
        licence.statut = "active"
        licence_id = str(licence.id)
    demande.decision = "acceptee" if corps.decision == "accepter" else "refusee"
    demande.motif_refus = motif if corps.decision == "refuser" else None
    demande.decide_par, demande.decide_le = admin.id, maintenant_utc()
    db.flush()
    journal.ecrire(
        db,
        acteur=str(admin.id),
        action=f"education.{demande.decision}",
        objet=demande,
        details={"motif": motif, "licence_id": licence_id, "email_simule": True},
    )
    db.commit()
    return _demande(db, demande)


# --- D4 · Retraits et signalements --------------------------------------------------


@router.get("/signalements")
def signalements(admin: Admin, db: Base, tout: bool = False) -> dict:
    """Demandes de retrait et signalements ; par défaut, seulement ce qui attend une décision."""
    requete_r = select(DemandeRetrait).order_by(DemandeRetrait.cree_le.desc())
    requete_s = select(Signalement).order_by(Signalement.cree_le.desc())
    if not tout:
        requete_r = requete_r.where(DemandeRetrait.statut == "a_decider")
        requete_s = requete_s.where(Signalement.statut == "ouvert")
    return {
        "retraits": [
            {
                "id": str(d.id),
                "sequence_id": str(d.sequence_id),
                "sequence_titre": _titre(db, d.sequence_id),
                "qui": d.qui,
                "moment": d.moment,
                "message": d.message,
                "a_piece_identite": bool(d.cle_piece_identite),
                "statut": d.statut,
                "cree_le": d.cree_le,
                "licences_suspendues": db.scalar(
                    select(func.count()).where(
                        Licence.sequence_id == d.sequence_id,
                        Licence.statut == "suspendue",
                    )
                ),
            }
            for d in db.scalars(requete_r)
        ],
        "signalements": [
            {
                "id": str(s.id),
                "sequence_id": str(s.sequence_id),
                "sequence_titre": _titre(db, s.sequence_id),
                "type": s.type,
                "message": s.message,
                "statut": s.statut,
                "cree_le": s.cree_le,
            }
            for s in db.scalars(requete_s)
        ],
    }


class DecisionRetrait(Strict):
    decision: Literal["retirer", "retablir"]
    motif: str = Field(min_length=1, max_length=2000)


@router.post("/retraits/{demande_id}/decision")
def decider_retrait(
    demande_id: uuid.UUID, corps: DecisionRetrait, admin: Admin, db: Base
) -> dict:
    """Retirer : séquence retirée, licences remboursées (simulé). Rétablir : accord trouvé."""
    demande = db.get(DemandeRetrait, demande_id)
    if demande is None:
        raise HTTPException(404, "Demande introuvable.")
    try:
        retraits.decider_retrait(
            db, demande, "retiree" if corps.decision == "retirer" else "retablie", admin
        )
    except ValueError as erreur:
        raise HTTPException(409, str(erreur)) from None
    journal.ecrire(
        db,
        acteur=str(admin.id),
        action="retrait.motif",
        objet=demande,
        details={"motif": corps.motif.strip(), "decision": corps.decision},
    )
    db.commit()
    return {"id": str(demande.id), "statut": demande.statut}


class DecisionSignalement(Strict):
    decision: Literal["traite", "rejete"]
    motif: str | None = Field(default=None, max_length=2000)


@router.post("/signalements/{signalement_id}/decision")
def decider_signalement(
    signalement_id: uuid.UUID, corps: DecisionSignalement, admin: Admin, db: Base
) -> dict:
    signalement = db.get(Signalement, signalement_id)
    if signalement is None:
        raise HTTPException(404, "Signalement introuvable.")
    if signalement.statut != "ouvert":
        raise HTTPException(409, "Ce signalement a déjà été traité.")
    signalement.statut = corps.decision
    db.flush()
    journal.ecrire(
        db,
        acteur=str(admin.id),
        action=f"signalement.{corps.decision}",
        objet=signalement,
        details={"motif": (corps.motif or "").strip() or None},
    )
    db.commit()
    return {"id": str(signalement.id), "statut": signalement.statut}


# --- D6 · Journal --------------------------------------------------------------------


@router.get("/journal")
def lire_journal(
    admin: Admin,
    db: Base,
    page: Annotated[int, Query(ge=1, le=10_000)] = 1,
    action: Annotated[str | None, Query(max_length=100)] = None,
) -> dict:
    """Lecture seule, la plus récente d'abord, et vérification de la chaîne d'empreintes."""
    par_page = 50
    requete = select(Journal)
    if action:
        requete = requete.where(Journal.action.startswith(action))
    lignes = db.scalars(
        requete.order_by(Journal.id.desc())
        .offset((page - 1) * par_page)
        .limit(par_page)
    )
    rompue = journal.verifier_chaine(db)
    return {
        "page": page,
        "lignes": [
            {
                "id": ligne.id,
                "horodatage": ligne.horodatage,
                "acteur": ligne.acteur,
                "action": ligne.action,
                "objet_type": ligne.objet_type,
                "objet_id": ligne.objet_id,
                "details": ligne.details,
            }
            for ligne in lignes
        ],
        "chaine_intacte": rompue is None,
        "premiere_ligne_incoherente": rompue.id if rompue else None,
        "verifie_le": datetime.now(tz=maintenant_utc().tzinfo),
    }
