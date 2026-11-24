"""Espace de l'équipe Eterna, suite (D1, D3, D5, D6).

- D3 : un archiveur ne publie rien tant que son compte n'est pas vérifié.
- D5 : chiffres du mois, virements de la part des archiveurs (80 %), simulés en démo,
  remboursements, relevé CSV.
- D6 : journal lisible (catégories, noms des personnes), export CSV. Lecture seule :
  le journal n'est jamais modifié (règle 12).
"""

import csv
import io
import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.security import exiger_role
from app.models import Archive, Journal, Licence, Sequence, Utilisateur, Virement
from app.models.base import maintenant_utc
from app.services import journal, stockage

router = APIRouter(prefix="/admin", tags=["admin"])
Admin = Annotated[Utilisateur, Depends(exiger_role("admin"))]
Base = Annotated[Session, Depends(get_db)]

CATEGORIES_JOURNAL: dict[str, tuple[str, ...]] = {
    "signatures": ("archive.signature",),
    "licences": ("licence.",),
    "decisions": (
        "education.",
        "retrait.",
        "signalement.",
        "archiveur.verifie",
        "archiveur.refuse",
        "contact.traite",
        "virements.",
    ),
    "connexions": ("connexion.", "compte.deconnexion"),
}


def _periode(texte: str | None) -> tuple[str, datetime, datetime]:
    """« 2026-11 » → bornes UTC du mois ; par défaut, le mois en cours."""
    maintenant = maintenant_utc()
    if texte is None:
        annee, mois = maintenant.year, maintenant.month
    else:
        try:
            annee, mois = (int(x) for x in texte.split("-"))
            datetime(annee, mois, 1)
        except ValueError:
            raise HTTPException(422, "Période attendue au format AAAA-MM.") from None
    debut = datetime(annee, mois, 1, tzinfo=UTC)
    fin = datetime(annee + (mois == 12), mois % 12 + 1, 1, tzinfo=UTC)
    return f"{annee:04d}-{mois:02d}", debut, fin


def _noms(db: Session, identifiants: set[str]) -> dict[str, str]:
    """Nom lisible de chaque acteur du journal (« Ines, équipe Eterna »…)."""
    uuids = []
    for i in identifiants:
        try:
            uuids.append(uuid.UUID(i))
        except (TypeError, ValueError):
            continue
    noms = {"ia": "IA (traitement automatique)", "systeme": "Automatique"}
    for u in db.scalars(select(Utilisateur).where(Utilisateur.id.in_(uuids))):
        suffixe = {
            "admin": ", équipe Eterna",
            "archiveur": f", {u.organisation}" if u.organisation else "",
        }
        noms[str(u.id)] = f"{u.nom}{suffixe.get(u.role, '')}"
    return noms


# --- D3 · Nouveaux archiveurs --------------------------------------------------------


class DecisionArchiveur(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decision: Literal["valider", "refuser"]
    motif: str | None = Field(default=None, max_length=500)


def _archiveur(db: Session, u: Utilisateur, noms: dict[str, str]) -> dict:
    return {
        "id": str(u.id),
        "organisation": u.organisation,
        "nom": u.nom,
        "email": u.email,
        "cree_le": u.cree_le,
        "statut": u.statut_verification,
        "motif": u.motif_verification,
        "verifie_le": u.verifie_le,
        "verifie_par": noms.get(str(u.verifie_par)) if u.verifie_par else None,
        "document": stockage.lien_document(u.cle_document_verification)
        if u.cle_document_verification
        else None,
        "archives": db.scalar(
            select(func.count(Archive.id)).where(Archive.proprietaire_id == u.id)
        ),
    }


@router.get("/archiveurs")
def archiveurs(admin: Admin, db: Base) -> dict:
    """Comptes à vérifier, puis les derniers vérifiés ou refusés."""
    a_verifier = list(
        db.scalars(
            select(Utilisateur)
            .where(
                Utilisateur.role == "archiveur",
                Utilisateur.statut_verification == "a_verifier",
            )
            .order_by(Utilisateur.cree_le)
        )
    )
    traites = list(
        db.scalars(
            select(Utilisateur)
            .where(
                Utilisateur.role == "archiveur",
                Utilisateur.statut_verification != "a_verifier",
            )
            .order_by(
                Utilisateur.verifie_le.desc().nulls_last(), Utilisateur.cree_le.desc()
            )
            .limit(20)
        )
    )
    noms = _noms(db, {str(u.verifie_par) for u in traites if u.verifie_par})
    return {
        "a_verifier": [_archiveur(db, u, noms) for u in a_verifier],
        "traites": [_archiveur(db, u, noms) for u in traites],
    }


@router.post("/archiveurs/{archiveur_id}/decision")
def decider_archiveur(
    archiveur_id: uuid.UUID, corps: DecisionArchiveur, admin: Admin, db: Base
) -> dict:
    """Valider (il peut publier) ou refuser (avec un motif) ; inscrit au journal."""
    u = db.get(Utilisateur, archiveur_id)
    if u is None or u.role != "archiveur":
        raise HTTPException(404, "Ce compte archiveur est introuvable.")
    if corps.decision == "refuser" and not (corps.motif and corps.motif.strip()):
        raise HTTPException(422, "Indiquez le motif du refus : l'archiveur le verra.")
    u.statut_verification = "verifie" if corps.decision == "valider" else "refuse"
    u.motif_verification = corps.motif.strip() if corps.decision == "refuser" else None
    u.verifie_par, u.verifie_le = admin.id, maintenant_utc()
    journal.ecrire(
        db,
        acteur=str(admin.id),
        action="archiveur.verifie"
        if corps.decision == "valider"
        else "archiveur.refuse",
        objet=u,
        details={"motif": u.motif_verification, "email_simule": True},
    )
    db.commit()
    return _archiveur(db, u, _noms(db, {str(admin.id)}))


# --- D5 · Finances ---------------------------------------------------------------------


def _ventes(
    db: Session, debut: datetime, fin: datetime
) -> list[tuple[Licence, Archive, Sequence]]:
    return list(
        db.execute(
            select(Licence, Archive, Sequence)
            .join(Sequence, Sequence.id == Licence.sequence_id)
            .join(Archive, Archive.id == Sequence.archive_id)
            .where(
                Licence.prix_millimes > 0,
                Licence.cree_le >= debut,
                Licence.cree_le < fin,
                Licence.statut != "en_attente",
            )
            .order_by(Licence.cree_le)
        ).all()
    )


@router.get("/finances")
def finances(
    admin: Admin, db: Base, periode: Annotated[str | None, Query(max_length=7)] = None
) -> dict:
    """Licences payantes du mois, parts 80/20, remboursements, virements à préparer."""
    cle, debut, fin = _periode(periode)
    ventes = _ventes(db, debut, fin)
    gardees = [(lic, a) for lic, a, _ in ventes if lic.statut != "annulee"]
    remboursees = [(lic, s) for lic, _, s in ventes if lic.statut == "annulee"]
    deja = {
        v.archiveur_id: v
        for v in db.scalars(select(Virement).where(Virement.periode == cle))
    }
    par_archiveur: dict[uuid.UUID, dict] = {}
    for lic, archive in gardees:
        ligne = par_archiveur.setdefault(
            archive.proprietaire_id, {"licences": 0, "montant_millimes": 0}
        )
        ligne["licences"] += 1
        ligne["montant_millimes"] += lic.part_archiveur_millimes
    virements = []
    for archiveur_id, ligne in par_archiveur.items():
        u = db.get(Utilisateur, archiveur_id)
        verse = deja.get(archiveur_id)
        virements.append(
            {
                "archiveur_id": str(archiveur_id),
                "archiveur": (u.organisation or u.nom) if u else "Compte supprimé",
                **ligne,
                "rib_fin": (
                    verse.rib_fin if verse else (u.rib[-4:] if u and u.rib else None)
                ),
                "statut": "verse"
                if verse
                else ("pret" if u and u.rib else "compte_manquant"),
            }
        )
    virements.sort(key=lambda v: -v["montant_millimes"])
    acheteurs = {
        u.id: u.nom
        for u in db.scalars(
            select(Utilisateur).where(
                Utilisateur.id.in_([lic.createur_id for lic, _ in remboursees])
            )
        )
    }
    return {
        "periode": cle,
        "mode_demo": settings.mode_demo,
        "licences_payantes": {
            "nombre": len(gardees),
            "montant_millimes": sum(lic.prix_millimes for lic, _ in gardees),
        },
        "part_archiveurs_millimes": sum(
            lic.part_archiveur_millimes for lic, _ in gardees
        ),
        "part_eterna_millimes": sum(lic.part_eterna_millimes for lic, _ in gardees),
        "remboursements": {
            "nombre": len(remboursees),
            "montant_millimes": sum(lic.prix_millimes for lic, _ in remboursees),
        },
        "virements": virements,
        "remboursements_lignes": [
            {
                "licence": lic.numero,
                "acheteur": acheteurs.get(lic.createur_id, "Compte supprimé"),
                "sequence": s.titre,
                "montant_millimes": lic.prix_millimes,
                "date": lic.cree_le,
                "raison": "Séquence retirée après une demande de retrait",
            }
            for lic, s in remboursees
        ],
    }


class LancementVirements(BaseModel):
    model_config = ConfigDict(extra="forbid")

    periode: str = Field(pattern=r"^\d{4}-\d{2}$")


@router.post("/virements")
def lancer_virements(corps: LancementVirements, admin: Admin, db: Base) -> dict:
    """Verse la part des archiveurs qui ont un compte (simulé en démo), une fois par mois."""
    resume = finances(admin, db, corps.periode)
    faits = []
    for v in resume["virements"]:
        if v["statut"] != "pret":
            continue
        db.add(
            Virement(
                archiveur_id=uuid.UUID(v["archiveur_id"]),
                periode=resume["periode"],
                licences=v["licences"],
                montant_millimes=v["montant_millimes"],
                rib_fin=v["rib_fin"],
                simule=True,
                lance_par=admin.id,
            )
        )
        faits.append(v)
    journal.ecrire(
        db,
        acteur=str(admin.id),
        action="virements.lances",
        objet=("periode", resume["periode"]),
        details={
            "virements": len(faits),
            "montant_millimes": sum(v["montant_millimes"] for v in faits),
            "simule": True,
        },
    )
    db.commit()
    return {"periode": resume["periode"], "virements": len(faits), "simule": True}


def _formule(c: object) -> bool:
    """Cellule qu'un tableur lirait comme une formule (injection CSV, OWASP)."""
    return isinstance(c, str) and c[:1] != "" and c[0] in "=+-@\t\r"


def _csv(lignes: list[list[object]], nom: str) -> Response:
    tampon = io.StringIO()
    # Point-virgule : le relevé s'ouvre directement dans un tableur en français.
    ecrivain = csv.writer(tampon, delimiter=";")
    for ligne in lignes:
        ecrivain.writerow(["'" + c if _formule(c) else c for c in ligne])
    return Response(
        content="﻿" + tampon.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{nom}"'},
    )


@router.get("/finances.csv")
def releve_csv(
    admin: Admin, db: Base, periode: Annotated[str | None, Query(max_length=7)] = None
) -> Response:
    """« Exporter le relevé » : une ligne par licence payante du mois (montants en DT)."""
    cle, debut, fin = _periode(periode)
    lignes: list[list[object]] = [
        [
            "Licence",
            "Date",
            "Usage",
            "Statut",
            "Séquence",
            "Archiveur",
            "Prix (DT)",
            "Part archiveur (DT)",
            "Part Eterna (DT)",
        ]
    ]
    for lic, archive, s in _ventes(db, debut, fin):
        proprietaire = db.get(Utilisateur, archive.proprietaire_id)
        lignes.append(
            [
                lic.numero,
                lic.cree_le.date().isoformat(),
                lic.usage,
                lic.statut,
                s.titre or "",
                (proprietaire.organisation or proprietaire.nom) if proprietaire else "",
                f"{lic.prix_millimes / 1000:.3f}".replace(".", ","),
                f"{lic.part_archiveur_millimes / 1000:.3f}".replace(".", ","),
                f"{lic.part_eterna_millimes / 1000:.3f}".replace(".", ","),
            ]
        )
    return _csv(lignes, f"releve-eterna-{cle}.csv")


# --- D6 · Journal lisible ------------------------------------------------------------


def _requete_journal(categorie: str | None):
    requete = select(Journal)
    if categorie:
        prefixes = CATEGORIES_JOURNAL.get(categorie)
        if prefixes is None:
            raise HTTPException(422, "Catégorie inconnue.")
        requete = requete.where(or_(*(Journal.action.startswith(p) for p in prefixes)))
    return requete.order_by(Journal.id.desc())


@router.get("/journal/lignes")
def journal_lisible(
    admin: Admin,
    db: Base,
    categorie: Annotated[str | None, Query(max_length=20)] = None,
    page: Annotated[int, Query(ge=1, le=10_000)] = 1,
) -> dict:
    """Journal avec le nom de chaque acteur ; la chaîne d'empreintes est vérifiée."""
    par_page = 50
    lignes = list(
        db.scalars(
            _requete_journal(categorie)
            .offset((page - 1) * par_page)
            .limit(par_page + 1)
        )
    )
    suite = len(lignes) > par_page
    lignes = lignes[:par_page]
    noms = _noms(db, {ligne.acteur for ligne in lignes})
    rompue = journal.verifier_chaine(db)
    return {
        "page": page,
        "suite": suite,
        "chaine_intacte": rompue is None,
        "lignes": [
            {
                "id": ligne.id,
                "horodatage": ligne.horodatage,
                "action": ligne.action,
                "acteur": noms.get(ligne.acteur, ligne.acteur),
                "objet_type": ligne.objet_type,
                "objet_id": ligne.objet_id,
                "details": ligne.details,
            }
            for ligne in lignes
        ],
    }


@router.get("/journal.csv")
def journal_csv(
    admin: Admin,
    db: Base,
    categorie: Annotated[str | None, Query(max_length=20)] = None,
) -> Response:
    """« Exporter » : le journal (10 000 lignes au plus), du plus récent au plus ancien."""
    lignes = list(db.scalars(_requete_journal(categorie).limit(10_000)))
    noms = _noms(db, {ligne.acteur for ligne in lignes})
    contenu: list[list[object]] = [
        ["Date et heure (UTC)", "Action", "Par", "Objet", "Identifiant", "Empreinte"]
    ]
    contenu += [
        [
            ligne.horodatage.isoformat(),
            ligne.action,
            noms.get(ligne.acteur, ligne.acteur),
            ligne.objet_type or "",
            ligne.objet_id or "",
            ligne.empreinte,
        ]
        for ligne in lignes
    ]
    return _csv(contenu, "journal-eterna.csv")


# --- D1 · Tableau de bord ------------------------------------------------------------


@router.get("/tableau")
def tableau(admin: Admin, db: Base) -> dict:
    """Chiffres du tableau de bord qui ne sont pas dans /admin/resume."""
    cle, debut, _ = _periode(None)
    archiveurs_actifs = db.scalar(
        select(func.count(func.distinct(Archive.proprietaire_id))).where(
            Archive.statut == "publiee"
        )
    )
    nouveaux = db.scalar(
        select(func.count(Utilisateur.id)).where(
            Utilisateur.role == "archiveur", Utilisateur.cree_le >= debut
        )
    )
    publiees = db.scalar(
        select(func.count(Sequence.id)).where(Sequence.statut == "publiee")
    )
    gratuites = db.scalar(
        select(func.count(Licence.id)).where(
            Licence.prix_millimes == 0,
            Licence.cree_le >= debut,
            Licence.statut == "active",
        )
    )
    a_verser = finances(admin, db, None)
    pretes = [v for v in a_verser["virements"] if v["statut"] != "verse"]
    recentes = list(db.scalars(select(Journal).order_by(Journal.id.desc()).limit(6)))
    noms = _noms(db, {ligne.acteur for ligne in recentes})
    return {
        "periode": cle,
        "archiveurs_actifs": int(archiveurs_actifs or 0),
        "nouveaux_archiveurs_mois": int(nouveaux or 0),
        "sequences_publiees": int(publiees or 0),
        "licences_gratuites_mois": int(gratuites or 0),
        "virements_a_verser": {
            "archiveurs": len(pretes),
            "montant_millimes": sum(v["montant_millimes"] for v in pretes),
        },
        "activite": [
            {
                "horodatage": ligne.horodatage,
                "action": ligne.action,
                "acteur": noms.get(ligne.acteur, ligne.acteur),
                "objet_type": ligne.objet_type,
            }
            for ligne in recentes
        ],
    }
