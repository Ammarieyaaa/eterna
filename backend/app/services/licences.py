"""Service licences : calcul des tarifs, partage 80/20 et logique métier.

Règle 11 : commission transparente : 80 % pour l'archiveur, 20 % pour Eterna,
visible des deux côtés. Tous les montants sont en millimes (entiers).

Tarifs :
  - Documentaire : prix fixé par l'archiveur (2 ans, monde entier).
  - Réseaux sociaux : 45 % du prix documentaire (1 an, monde entier).
  - Éducation / Recherche : gratuit, sur justificatif.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models import Archive, Utilisateur
from app.models.licences import DemandeEducation, Facture, Licence, Paiement
from app.models.sequences import Sequence
from app.services import journal, retraits
from app.services.recherche import est_visible

# Répartition (en centièmes d'entiers, donc 80 et 20 exactement).
PART_ARCHIVEUR = 80  # % (70 avant le 24 novembre 2026)
PART_ETERNA = 30  # %

# Durées par usage.
DUREE_DOCUMENTAIRE_ANS = 2
DUREE_RESEAUX_ANS = 1
# Licence éducation : gratuite, valable un an, renouvelable par une nouvelle demande.
DUREE_EDUCATION_ANS = 1
# « Expire bientôt » : le créateur peut demander le renouvellement dans ce délai.
RENOUVELLEMENT_JOURS = 30

# Facteur réseaux sociaux : 45 % du prix documentaire.
FACTEUR_RESEAUX = 45  # %

MOYENS_PAIEMENT = ("carte", "edinar", "flouci", "paypal")

ANNEE_COURANTE = datetime.now(UTC).year


# ---------------------------------------------------------------------------
# Calcul des montants
# ---------------------------------------------------------------------------


def calculer_partage(prix_millimes: int) -> tuple[int, int]:
    """Renvoie (part_archiveur, part_eterna) en millimes, sans reste.

    La part Eterna absorbe l'arrondi pour que part_archiveur + part_eterna
    = prix_millimes exactement (règle 11).
    """
    part_archiveur = (prix_millimes * PART_ARCHIVEUR) // 100
    part_eterna = prix_millimes - part_archiveur
    return part_archiveur, part_eterna


def prix_pour_usage(sequence: Sequence, usage: str) -> int:
    """Prix en millimes selon l'usage demandé.

    - documentaire : prix de l'archiveur (obligatoire pour ce type).
    - reseaux : 45 % du prix documentaire.
    - education : 0.
    """
    if usage == "education":
        return 0
    if sequence.prix_documentaire_millimes is None:
        raise ValueError(
            "Cette séquence n'a pas de prix documentaire défini par l'archiveur."
        )
    prix_doc = sequence.prix_documentaire_millimes
    if usage == "documentaire":
        return prix_doc
    if usage == "reseaux":
        return (prix_doc * FACTEUR_RESEAUX) // 100
    raise ValueError(f"Usage inconnu : {usage!r}")


def duree_pour_usage(usage: str) -> tuple[datetime, datetime | None]:
    """Renvoie (debut, fin) en UTC selon l'usage."""
    debut = datetime.now(UTC)
    if usage == "documentaire":
        fin = debut + timedelta(days=DUREE_DOCUMENTAIRE_ANS * 365)
    elif usage == "reseaux":
        fin = debut + timedelta(days=DUREE_RESEAUX_ANS * 365)
    elif usage == "education":
        fin = debut + timedelta(days=DUREE_EDUCATION_ANS * 365)
    else:
        fin = None
    return debut, fin


def marquer_expirees(db: Session, createur_id: uuid.UUID | None = None) -> int:
    """Passe à « expiree » les licences actives dont la fin est dépassée.

    Appelé à la lecture (liste, détail) : pas de tâche planifiée à surveiller. Chaque
    expiration est inscrite au journal (règle 12). Renvoie le nombre de licences expirées.
    """
    requete = select(Licence).where(
        Licence.statut == "active",
        Licence.fin.is_not(None),
        Licence.fin <= datetime.now(UTC),
    )
    if createur_id is not None:
        requete = requete.where(Licence.createur_id == createur_id)
    expirees = list(db.scalars(requete))
    for licence in expirees:
        licence.statut = "expiree"
        journal.ecrire(
            db,
            acteur="systeme",
            action="licence.expiree",
            objet=licence,
            details={"numero": licence.numero, "usage": licence.usage},
        )
    if expirees:
        db.flush()
    return len(expirees)


def renouvelable(licence: Licence, maintenant: datetime | None = None) -> bool:
    """Une licence éducation se renouvelle quand elle est expirée ou finit dans 30 jours."""
    if licence.usage != "education" or licence.fin is None:
        return False
    if licence.statut == "expiree":
        return True
    maintenant = maintenant or datetime.now(UTC)
    return licence.statut == "active" and licence.fin - maintenant <= timedelta(
        days=RENOUVELLEMENT_JOURS
    )


def territoire_pour_usage(_usage: str) -> str:
    return "monde entier"


# ---------------------------------------------------------------------------
# Numéros séquentiels
# ---------------------------------------------------------------------------


class SequenceIndisponible(Exception):
    """La séquence n'est plus visible (retrait, blocage) : 409."""


EDUCATION_FERMEE = (
    "L'archiveur ne propose pas de licence éducation gratuite pour cette séquence."
)


class EducationFermee(ValueError):
    """L'archiveur a refusé la licence éducation gratuite au dépôt."""


def education_ouverte(db: Session, sequence: Sequence) -> bool:
    archive = db.get(Archive, sequence.archive_id)
    return archive is not None and archive.education_gratuite


def verifier_usage_ouvert(db: Session, sequence: Sequence, usage: str) -> None:
    if usage == "education" and not education_ouverte(db, sequence):
        raise EducationFermee(EDUCATION_FERMEE)


# Verrous de transaction PostgreSQL : deux achats simultanés ne peuvent pas compter
# les numéros existants en même temps, donc jamais de numéro en double.
_VERROU_NUMERO_LICENCE = 0x4C494345  # « LICE »
_VERROU_NUMERO_FACTURE = 0x46414354  # « FACT »


def _verrouiller(db: Session, cle: int) -> None:
    db.execute(text("SELECT pg_advisory_xact_lock(:cle)"), {"cle": cle})


def _prochain_numero_licence(db: Session) -> str:
    """Génère le prochain numéro ETR-AAAA-NNNNN (séquentiel, sans trou)."""
    _verrouiller(db, _VERROU_NUMERO_LICENCE)
    annee = datetime.now(UTC).year
    prefixe = f"ETR-{annee}-"
    compte = (
        db.scalar(select(func.count()).where(Licence.numero.startswith(prefixe))) or 0
    )
    return f"{prefixe}{compte + 1:05d}"


def _prochain_numero_facture(db: Session) -> str:
    """Génère le prochain numéro F-AAAA-NNNNN."""
    _verrouiller(db, _VERROU_NUMERO_FACTURE)
    annee = datetime.now(UTC).year
    prefixe = f"F-{annee}-"
    compte = (
        db.scalar(select(func.count()).where(Facture.numero.startswith(prefixe))) or 0
    )
    return f"{prefixe}{compte + 1:05d}"


# ---------------------------------------------------------------------------
# Logique métier
# ---------------------------------------------------------------------------


def sequence_visible(db: Session, sequence_id: uuid.UUID) -> Sequence | None:
    """Renvoie la séquence si elle est visible, None sinon (règles 1 et 10).

    Même règle que la recherche : la vue `sequences_visibles` (séquence et archive
    publiées, droits confirmés, accords des personnes filmées, aucune demande de
    retrait en cours). Une séquence sous demande de retrait ne se licencie pas.
    """
    if not est_visible(db, sequence_id):
        return None
    return db.scalar(select(Sequence).where(Sequence.id == sequence_id))


def etablir_devis(db: Session, sequence_id: uuid.UUID, usage: str) -> dict[str, Any]:
    """Calcule un devis sans rien écrire en base.

    Retourne le récapitulatif complet : usage, durée, territoire, total,
    part de l'archiveur, part d'Eterna et ce que comprend la licence.
    """
    sequence = sequence_visible(db, sequence_id)
    if sequence is None:
        raise LookupError("Séquence introuvable ou non publiée.")
    verifier_usage_ouvert(db, sequence, usage)

    prix = prix_pour_usage(sequence, usage)
    part_archiveur, part_eterna = calculer_partage(prix)
    debut, fin = duree_pour_usage(usage)
    territoire = territoire_pour_usage(usage)

    comprend = {
        "documentaire": "Utilisation dans une œuvre documentaire, 2 ans, monde entier.",
        "reseaux": "Diffusion sur les réseaux sociaux, 1 an, monde entier.",
        "education": "Usage éducatif ou de recherche, gratuit, sur justificatif, 1 an, renouvelable.",
    }[usage]

    return {
        "sequence_id": str(sequence_id),
        "usage": usage,
        "territoire": territoire,
        "debut": debut.isoformat(),
        "fin": fin.isoformat() if fin else None,
        "prix_millimes": prix,
        "part_archiveur_millimes": part_archiveur,
        "part_eterna_millimes": part_eterna,
        "comprend": comprend,
        "paiement_simule": usage != "education",
    }


def creer_licence(
    db: Session,
    createur: Utilisateur,
    sequence_id: uuid.UUID,
    usage: str,
    conditions_acceptees: bool,
    *,
    valider: bool = True,
) -> Licence:
    """Crée une licence en base.

    - Éducation → `en_attente_justificatif` (décision dans D2).
    - Autres → `en_attente_paiement`.
    """
    if not conditions_acceptees:
        raise ValueError("Les conditions d'utilisation doivent être acceptées.")

    retraits.verrouiller_sequence(db, sequence_id)
    sequence = sequence_visible(db, sequence_id)
    if sequence is None:
        raise LookupError("Séquence introuvable ou non publiée.")
    verifier_usage_ouvert(db, sequence, usage)

    prix = prix_pour_usage(sequence, usage)
    part_archiveur, part_eterna = calculer_partage(prix)
    debut, fin = duree_pour_usage(usage)

    statut = (
        "en_attente_justificatif" if usage == "education" else "en_attente_paiement"
    )
    # Le modèle Licence utilise les statuts du ticket : on adapte au modèle existant.
    # Le statut BD est « en_attente » ; on stocke le détail dans journal.
    statut_bd = "en_attente"

    numero = _prochain_numero_licence(db)
    licence = Licence(
        numero=numero,
        sequence_id=sequence_id,
        createur_id=createur.id,
        usage=usage,
        statut=statut_bd,
        prix_millimes=prix,
        part_archiveur_millimes=part_archiveur,
        part_eterna_millimes=part_eterna,
        debut=debut,
        fin=fin,
        territoire=territoire_pour_usage(usage),
    )
    db.add(licence)
    db.flush()

    journal.ecrire(
        db,
        acteur=str(createur.id),
        action="licence.creee",
        objet=licence,
        details={"usage": usage, "statut": statut, "prix_millimes": prix},
    )
    if valider:
        db.commit()
    return licence


def _licence_a_payer(
    db: Session, createur: Utilisateur, licence_id: uuid.UUID
) -> Licence:
    """Licence du créateur, en attente de paiement, verrouillée, séquence encore visible."""
    # La séquence d'abord (un retrait en cours attend, ou fait attendre), la ligne de la
    # licence ensuite : deux paiements simultanés de la même licence sont impossibles.
    sequence_id = db.scalar(select(Licence.sequence_id).where(Licence.id == licence_id))
    if sequence_id is not None:
        retraits.verrouiller_sequence(db, sequence_id)
    licence = db.scalar(
        select(Licence)
        .where(Licence.id == licence_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if licence is None:
        raise LookupError("Licence introuvable.")
    if licence.createur_id != createur.id:
        raise PermissionError("Vous ne pouvez payer que vos propres licences.")
    # Règle 10 : une demande de retrait arrivée depuis la création de la licence
    # bloque la séquence, et donc son paiement.
    if sequence_visible(db, licence.sequence_id) is None:
        raise SequenceIndisponible(
            "Cette séquence n'est plus disponible : aucun paiement n'a été effectué."
        )
    if licence.statut != "en_attente":
        raise ValueError(f"La licence est déjà dans l'état « {licence.statut} ».")
    if licence.usage == "education":
        raise ValueError(
            "Les licences éducation sont gratuites et ne nécessitent pas de paiement."
        )
    return licence


def _encaisser(
    db: Session,
    licence: Licence,
    moyen: str,
    *,
    simule: bool,
    acteur: str,
    statut: str = "active",
    details: dict[str, Any] | None = None,
) -> Facture:
    """Paiement, facture, licence active et journal, dans la même transaction."""
    paiement = Paiement(
        licence_id=licence.id,
        moyen=moyen,
        montant_millimes=licence.prix_millimes,
        simule=simule,
    )
    db.add(paiement)
    db.flush()

    numero_facture = _prochain_numero_facture(db)
    facture = Facture(
        numero=numero_facture,
        licence_id=licence.id,
        paiement_id=paiement.id,
        montant_millimes=licence.prix_millimes,
    )
    db.add(facture)

    licence.statut = statut
    db.flush()

    journal.ecrire(
        db,
        acteur=acteur,
        action="licence.payee",
        objet=licence,
        details={
            "moyen": moyen,
            "montant_millimes": licence.prix_millimes,
            "facture": numero_facture,
            "simule": simule,
        }
        | (details or {}),
    )
    db.commit()
    return facture


def payer_licence(
    db: Session,
    createur: Utilisateur,
    licence_id: uuid.UUID,
    moyen: str,
) -> tuple[Licence, Facture]:
    """Paiement simulé : aucune donnée bancaire n'est transmise ni conservée.

    - Vérifie que la licence appartient au créateur (403 sinon).
    - Passe la licence à « active ».
    - Crée un Paiement simulé et une Facture.
    - Inscrit l'événement au journal.
    """
    if moyen not in MOYENS_PAIEMENT:
        raise ValueError(f"Moyen de paiement inconnu : {moyen!r}")
    licence = _licence_a_payer(db, createur, licence_id)
    facture = _encaisser(db, licence, moyen, simule=True, acteur=str(createur.id))
    return licence, facture


# ---------------------------------------------------------------------------
# Paiement Flouci (réel, environnement développeur ou production selon les clés)
# ---------------------------------------------------------------------------


class PaiementEnCours(Exception):
    """Flouci n'a pas encore de résultat final (PENDING) : réessayer plus tard."""


class PaiementRefuse(Exception):
    """Flouci a refusé, ou la session a expiré : aucun débit."""


def demarrer_paiement_flouci(db: Session, createur: Utilisateur, licence_id: uuid.UUID):
    """Crée le paiement chez Flouci et renvoie le lien de sa page de paiement."""
    from app.core.config import settings
    from app.services import flouci

    licence = _licence_a_payer(db, createur, licence_id)
    base = settings.url_interface.rstrip("/")
    cree = flouci.creer_paiement(
        licence.prix_millimes,
        str(licence.id),
        f"{base}/paiement/{licence.id}/flouci?issue=succes",
        f"{base}/paiement/{licence.id}/flouci?issue=echec",
        settings.flouci_webhook or None,
    )
    journal.ecrire(
        db,
        acteur=str(createur.id),
        action="paiement.flouci.demande",
        objet=licence,
        details={
            "payment_id": cree.payment_id,
            "montant_millimes": licence.prix_millimes,
        },
    )
    db.commit()  # libère le verrou : le créateur part payer chez Flouci
    return cree


def confirmer_paiement_flouci(
    db: Session,
    payment_id: str,
    *,
    licence_id: uuid.UUID | None = None,
    acteur: str = "flouci",
) -> tuple[Licence, Facture]:
    """Confirme auprès de Flouci (`verify_payment`), puis active la licence.

    Idempotent : un retour et un webhook pour le même paiement ne créent qu'une facture.
    La licence vient de `developer_tracking_id` ; si `licence_id` est donné (retour du
    créateur), il doit correspondre. Le montant payé doit être le prix de la licence.
    """
    from app.services import flouci

    etat = flouci.verifier(payment_id)
    if etat.statut in flouci.STATUTS_EN_COURS:
        raise PaiementEnCours("Le paiement Flouci est encore en cours.")
    if etat.statut != "SUCCESS":
        raise PaiementRefuse(
            "Le paiement Flouci n'a pas abouti : aucun montant n'a été débité."
        )
    try:
        reference = uuid.UUID(str(etat.reference))
    except ValueError:
        raise PaiementRefuse(
            "Ce paiement Flouci ne correspond à aucune licence."
        ) from None
    if licence_id is not None and reference != licence_id:
        raise PaiementRefuse("Ce paiement Flouci concerne une autre licence.")

    sequence_id = db.scalar(select(Licence.sequence_id).where(Licence.id == reference))
    if sequence_id is None:
        raise LookupError("Licence introuvable.")
    retraits.verrouiller_sequence(db, sequence_id)
    licence = db.scalar(
        select(Licence)
        .where(Licence.id == reference)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if licence is None:
        raise LookupError("Licence introuvable.")
    if licence.statut in ("active", "suspendue"):
        facture = db.scalar(
            select(Facture)
            .where(Facture.licence_id == licence.id)
            .order_by(Facture.emise_le.desc())
        )
        if facture is not None:
            return licence, facture  # déjà confirmé (retour + webhook)
    if licence.statut != "en_attente":
        raise ValueError(f"La licence est déjà dans l'état « {licence.statut} ».")
    if etat.montant_millimes != licence.prix_millimes:
        raise PaiementRefuse("Le montant payé ne correspond pas au prix de la licence.")
    # Règle 10 : l'argent est déjà parti chez Flouci. Si la séquence a été bloquée
    # entre-temps, la licence naît suspendue, et l'équipe rétablit ou rembourse.
    visible = sequence_visible(db, sequence_id) is not None
    facture = _encaisser(
        db,
        licence,
        "flouci",
        simule=False,
        acteur=acteur,
        statut="active" if visible else "suspendue",
        details={"payment_id": payment_id, "sequence_visible": visible},
    )
    return licence, facture


def creer_demande_education(
    db: Session,
    createur: Utilisateur,
    sequence_id: uuid.UUID,
    etablissement: str,
    statut_personne: str,
    projet: str,
    cle_justificatif: str | None,
) -> DemandeEducation:
    """Enregistre une demande de licence éducation (décision dans D2)."""
    sequence = sequence_visible(db, sequence_id)
    if sequence is None:
        raise LookupError("Séquence introuvable ou non publiée.")
    verifier_usage_ouvert(db, sequence, "education")

    demande = DemandeEducation(
        createur_id=createur.id,
        sequence_id=sequence_id,
        etablissement=etablissement,
        statut_personne=statut_personne,
        projet=projet,
        cle_justificatif=cle_justificatif,
        decision="en_attente",
    )
    db.add(demande)
    db.flush()

    journal.ecrire(
        db,
        acteur=str(createur.id),
        action="licence.education.demandee",
        objet=demande,
        details={"sequence_id": str(sequence_id), "etablissement": etablissement},
    )
    db.commit()
    return demande
