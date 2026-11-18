"""Demandes de retrait et signalements (P-11).

Règle 10 : une demande de retrait d'une personne filmée bloque la séquence tout de
suite — elle sort de la recherche et de sa fiche (vue `sequences_visibles`), ses
licences actives sont suspendues — puis l'équipe décide. Règle 12 : chaque étape est
ajoutée au journal, rien n'y est effacé. La pièce d'identité ne sert qu'à vérifier
la demande : elle est supprimée dès la décision.
"""

from __future__ import annotations

import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import Archive, Licence, Sequence, Utilisateur
from app.models.base import maintenant_utc
from app.models.signalements import DemandeRetrait, Signalement
from app.services import journal, stockage

MOTIF_RETRAIT = "demande de retrait"
MOTIF_RETIREE = "retirée à la demande d'une personne filmée"
TYPES_SIGNALEMENT = ("sous_titres", "usage_non_autorise", "autre")


def demander_retrait(
    db: Session,
    sequence: Sequence,
    *,
    qui: str,
    moment: str | None,
    message: str,
    cle_piece: str | None,
) -> DemandeRetrait:
    """Enregistre la demande et bloque la séquence immédiatement."""
    demande = DemandeRetrait(
        sequence_id=sequence.id,
        qui=qui,
        moment=moment,
        message=message,
        cle_piece_identite=cle_piece,
    )
    db.add(demande)
    sequence.statut, sequence.motif_blocage = "bloquee", MOTIF_RETRAIT
    suspendues = db.execute(
        update(Licence)
        .where(Licence.sequence_id == sequence.id, Licence.statut == "active")
        .values(statut="suspendue")
    ).rowcount
    db.flush()
    archive = db.get(Archive, sequence.archive_id)
    journal.ecrire(
        db,
        acteur="public",
        action="retrait.demande",
        objet=sequence,
        details={
            "demande_id": str(demande.id),
            "qui": qui,
            "licences_suspendues": suspendues,
            # L'archiveur est prévenu par son tableau de bord (pas d'e-mail en démo).
            "archiveur_a_prevenir": str(archive.proprietaire_id) if archive else None,
        },
    )
    return demande


def decider_retrait(
    db: Session, demande: DemandeRetrait, decision: str, admin: Utilisateur
) -> DemandeRetrait:
    """Décision de l'équipe (P-13) : retirée ou rétablie. Supprime la pièce d'identité."""
    if demande.statut != "a_decider":
        raise ValueError("Cette demande a déjà été décidée.")
    if decision not in ("retiree", "retablie"):
        raise ValueError("Décision inconnue : « retiree » ou « retablie ».")
    sequence = db.get(Sequence, demande.sequence_id)
    piece = demande.cle_piece_identite
    demande.statut, demande.decide_par, demande.decide_le = (
        decision,
        admin.id,
        maintenant_utc(),
    )
    demande.cle_piece_identite = None
    if piece:
        stockage.supprimer_document(piece)

    autres = db.scalar(
        select(DemandeRetrait.id).where(
            DemandeRetrait.sequence_id == demande.sequence_id,
            DemandeRetrait.statut == "a_decider",
            DemandeRetrait.id != demande.id,
        )
    )
    if decision == "retiree":
        sequence.statut, sequence.motif_blocage = "bloquee", MOTIF_RETIREE
        nouveau_statut = "annulee"
    elif autres is None:
        sequence.statut, sequence.motif_blocage = "publiee", None
        nouveau_statut = "active"
    else:  # une autre demande attend encore : la séquence reste bloquée
        nouveau_statut = None
    suspendues = list(
        db.scalars(
            select(Licence).where(
                Licence.sequence_id == sequence.id, Licence.statut == "suspendue"
            )
        )
    )
    changees = 0
    if nouveau_statut:
        for licence in suspendues:
            licence.statut = nouveau_statut
        changees = len(suspendues)
    # Retirée : les licences en cours sont remboursées (paiement simulé : remboursement simulé).
    rembourse = (
        sum(lic.prix_millimes for lic in suspendues) if decision == "retiree" else 0
    )
    db.flush()
    journal.ecrire(
        db,
        acteur=str(admin.id),
        action=f"retrait.{decision}",
        objet=sequence,
        details={
            "demande_id": str(demande.id),
            "licences": {nouveau_statut: changees} if nouveau_statut else {},
            "remboursement_simule_millimes": rembourse,
            "piece_identite_supprimee": bool(piece),
        },
    )
    return demande


def signaler(
    db: Session, sequence: Sequence, type_: str, message: str, auteur: uuid.UUID | None
) -> Signalement:
    """Signalement (erreur de sous-titres, usage non autorisé…) : ne bloque rien, l'équipe trie."""
    signalement = Signalement(sequence_id=sequence.id, type=type_, message=message)
    db.add(signalement)
    db.flush()
    journal.ecrire(
        db,
        acteur=str(auteur) if auteur else "public",
        action="signalement.cree",
        objet=sequence,
        details={"signalement_id": str(signalement.id), "type": type_},
    )
    return signalement
