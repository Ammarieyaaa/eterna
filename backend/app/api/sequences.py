"""Séquences : fiche publique (B3) et corrections de l'archiveur (C5 à C9).

Règle 9 : aucune route de ce module ne peut publier une séquence. Les schémas de
modification n'ont pas de champ `statut` et refusent les champs inconnus ; seule la
signature (`POST /archives/{id}/signature`) publie.
"""

import logging
import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.security import utilisateur_courant
from app.models import (
    AccordPersonne,
    Archive,
    Segment,
    Sequence,
    SousTitre,
    Utilisateur,
)
from app.services import recherche as service
from app.services import verification

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/sequences", tags=["sequences"])


def _horodatage_vtt(secondes: float) -> str:
    ms = max(0, round(secondes * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


@router.get("/{sequence_id}/sous-titres.vtt", response_class=PlainTextResponse)
def sous_titres_vtt(
    sequence_id: uuid.UUID,
    db: Annotated[Session, Depends(get_db)],
    langue: Annotated[str, Query(max_length=10)] = "fr",
) -> PlainTextResponse:
    """Sous-titres WebVTT du lecteur (B3), timecodes relatifs à la séquence.

    Séquence visible seulement (404 sinon). `langue=original` : la transcription.
    """
    if not service.est_visible(db, sequence_id):
        raise HTTPException(404, "Cette séquence n'est pas disponible.")
    sequence = db.get(Sequence, sequence_id)
    if langue == "original":
        lignes = db.scalars(
            select(Segment)
            .where(Segment.sequence_id == sequence_id)
            .order_by(Segment.debut_s)
        ).all()
    else:
        lignes = db.scalars(
            select(SousTitre)
            .where(SousTitre.sequence_id == sequence_id, SousTitre.langue == langue)
            .order_by(SousTitre.debut_s)
        ).all()
    # Transparence (règles 2 et 6) : le fichier dit lui-même qu'il vient de l'IA.
    # Un bloc NOTE n'est jamais affiché par les lecteurs.
    mention = (
        "Transcription faite par l'IA (Eterna) : elle peut se tromper."
        if langue == "original"
        else "Sous-titres générés par l'IA (Eterna) : elle peut se tromper."
    )
    blocs = ["WEBVTT", "", f"NOTE {mention}", ""]
    for ligne in lignes:
        debut = _horodatage_vtt(ligne.debut_s - sequence.debut_s)
        fin = _horodatage_vtt(ligne.fin_s - sequence.debut_s)
        texte = ligne.texte.replace("-->", "→").strip()
        blocs += [f"{debut} --> {fin}", texte, ""]
    return PlainTextResponse("\n".join(blocs), media_type="text/vtt; charset=utf-8")


@router.get("/{sequence_id}")
def fiche(sequence_id: uuid.UUID, db: Annotated[Session, Depends(get_db)]) -> dict:
    """Fiche d'une séquence visible. Sinon 404, sans dire pourquoi (règles 1 et 10)."""
    resultat = service.fiche(db, sequence_id)
    if resultat is None:
        raise HTTPException(404, "Cette séquence n'est pas disponible.")
    return resultat


# --- Corrections de l'archiveur ------------------------------------------------------


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ModificationSequence(Strict):
    titre: str | None = Field(default=None, max_length=300)
    description: str | None = Field(default=None, max_length=5000)
    lieu: str | None = Field(default=None, max_length=200)
    annee: int | None = Field(default=None, ge=1880, le=2100)
    mots_cles: list[str] | None = Field(default=None, max_length=30)
    prix_documentaire_millimes: int | None = Field(default=None, ge=0, le=10_000_000)
    # Étapes validées sur cette séquence (ex. {"titres": true}).
    valide: dict[str, bool] | None = None


class Recoupe(Strict):
    a_s: float = Field(gt=0)


class LigneCorrigee(Strict):
    id: uuid.UUID
    texte: str = Field(min_length=1, max_length=1000)


class CorrectionSousTitres(Strict):
    lignes: list[LigneCorrigee] = Field(max_length=2000)


class Accord(Strict):
    id: uuid.UUID | None = None
    description: str = Field(min_length=1, max_length=500)
    statut: Literal["accord", "manquant", "refuse"]


class Accords(Strict):
    personnes: list[Accord] = Field(max_length=200)


def sequence_de_l_archiveur(
    sequence_id: uuid.UUID,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
) -> tuple[Sequence, Archive]:
    """La séquence et son archive, si l'utilisateur en est le propriétaire (sinon 404)."""
    sequence = db.get(Sequence, sequence_id)
    archive = db.get(Archive, sequence.archive_id) if sequence else None
    if archive is None or archive.proprietaire_id != utilisateur.id:
        raise HTTPException(404, "Séquence introuvable")
    return sequence, archive


Proprietaire = Annotated[tuple[Sequence, Archive], Depends(sequence_de_l_archiveur)]


def _modifiable(archive: Archive) -> None:
    try:
        verification.exiger_modifiable(archive)
    except verification.VerificationImpossible as erreur:
        raise HTTPException(409, str(erreur)) from None


@router.patch("/{sequence_id}")
def modifier(
    modification: ModificationSequence,
    cible: Proprietaire,
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Corrige titre, description, lieu, année, mots-clés, prix ; coche des étapes."""
    sequence, archive = cible
    _modifiable(archive)
    champs = modification.model_dump(exclude_unset=True, exclude={"valide"})
    for champ, valeur in champs.items():
        setattr(sequence, champ, valeur.strip() if isinstance(valeur, str) else valeur)
    if modification.valide:
        a_valider = [e for e, oui in modification.valide.items() if oui]
        a_retirer = [e for e, oui in modification.valide.items() if not oui]
        try:
            if a_valider:
                verification.valider(db, archive, a_valider, utilisateur, [sequence])
        except ValueError as erreur:
            raise HTTPException(422, str(erreur)) from None
        if a_retirer:
            sequence.validations = {
                e: v
                for e, v in (sequence.validations or {}).items()
                if e not in a_retirer
            }
    db.commit()
    return verification.resume_sequence(db, sequence)


@router.post("/{sequence_id}/recoupe", status_code=status.HTTP_201_CREATED)
def recouper(
    recoupe: Recoupe, cible: Proprietaire, db: Annotated[Session, Depends(get_db)]
) -> dict:
    """Coupe la séquence en deux (C5). Les deux moitiés sont à revalider."""
    sequence, archive = cible
    try:
        nouvelle = verification.recouper(db, archive, sequence, recoupe.a_s)
    except verification.VerificationImpossible as erreur:
        raise HTTPException(409, str(erreur)) from None
    db.commit()
    _refaire_apercus(archive.id)
    return verification.resume_sequence(db, nouvelle)


def _refaire_apercus(archive_id: uuid.UUID) -> None:
    """Demande au worker les aperçus des deux moitiés. Sans file : « en préparation »."""
    try:
        from redis import Redis
        from rq import Queue

        Queue("eterna", connection=Redis.from_url(settings.redis_url)).enqueue(
            "apercus.regenerer_apercus", str(archive_id), job_timeout=3600
        )
    except Exception:  # noqa: BLE001 — l'aperçu reste « en préparation », rien de faux
        logger.warning("Aperçus non relancés pour l'archive %s", archive_id)


@router.delete("/{sequence_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer(cible: Proprietaire, db: Annotated[Session, Depends(get_db)]) -> None:
    """Retire la séquence (C5) ; sa transcription reste attachée à l'archive."""
    sequence, archive = cible
    try:
        verification.supprimer(db, archive, sequence)
    except verification.VerificationImpossible as erreur:
        raise HTTPException(409, str(erreur)) from None
    db.commit()


def _lignes(db: Session, sequence: Sequence) -> list[dict]:
    """Lignes de sous-titres, avec le texte original prononcé au même moment (C7).

    L'original vient des passages transcrits qui chevauchent la ligne, avec leurs
    mots incertains : l'archiveur compare la traduction à ce qui a été dit.
    """
    segments = list(
        db.scalars(
            select(Segment)
            .where(Segment.sequence_id == sequence.id)
            .order_by(Segment.debut_s)
        )
    )

    def proches(st: SousTitre) -> list[Segment]:
        return [g for g in segments if g.debut_s < st.fin_s and g.fin_s > st.debut_s]

    lignes = []
    for st in db.scalars(
        select(SousTitre)
        .where(SousTitre.sequence_id == sequence.id)
        .order_by(SousTitre.langue, SousTitre.debut_s)
    ):
        origine = proches(st)
        lignes.append(
            {
                "id": str(st.id),
                "langue": st.langue,
                "debut_s": st.debut_s,
                "fin_s": st.fin_s,
                "texte": st.texte,
                "a_verifier": st.a_verifier,
                "relu": st.relu,
                "original": " ".join(g.texte.strip() for g in origine) or None,
                "langue_originale": next((g.langue for g in origine if g.langue), None),
                "mots_incertains": [
                    str(m.get("mot") if isinstance(m, dict) else m)
                    for g in origine
                    for m in (g.mots_incertains or [])
                ],
            }
        )
    return lignes


@router.get("/{sequence_id}/sous-titres")
def sous_titres(
    cible: Proprietaire, db: Annotated[Session, Depends(get_db)]
) -> list[dict]:
    return _lignes(db, cible[0])


@router.patch("/{sequence_id}/sous-titres")
def corriger_sous_titres(
    correction: CorrectionSousTitres,
    cible: Proprietaire,
    db: Annotated[Session, Depends(get_db)],
) -> list[dict]:
    """Lignes corrigées (C7) : chacune passe « relue »."""
    sequence, archive = cible
    _modifiable(archive)
    par_id = {
        st.id: st
        for st in db.scalars(
            select(SousTitre).where(SousTitre.sequence_id == sequence.id)
        )
    }
    inconnues = [str(ligne.id) for ligne in correction.lignes if ligne.id not in par_id]
    if inconnues:
        raise HTTPException(422, f"Lignes inconnues : {', '.join(inconnues)}")
    for ligne in correction.lignes:
        st = par_id[ligne.id]
        st.texte, st.relu, st.a_verifier = ligne.texte.strip(), True, False
    db.commit()
    return _lignes(db, sequence)


@router.patch("/{sequence_id}/accords")
def corriger_accords(
    accords: Accords, cible: Proprietaire, db: Annotated[Session, Depends(get_db)]
) -> dict:
    """Personnes filmées et leur accord (C8). Sans accord, la séquence sera bloquée."""
    sequence, archive = cible
    _modifiable(archive)
    existants = {
        a.id: a
        for a in db.scalars(
            select(AccordPersonne).where(AccordPersonne.sequence_id == sequence.id)
        )
    }
    gardes = set()
    for personne in accords.personnes:
        accord = existants.get(personne.id) if personne.id else None
        if personne.id and accord is None:
            raise HTTPException(422, f"Personne inconnue : {personne.id}")
        if accord is None:
            accord = AccordPersonne(sequence_id=sequence.id)
            db.add(accord)
        accord.description = personne.description.strip()
        accord.statut = personne.statut
        db.flush()
        gardes.add(accord.id)
    for accord_id, accord in existants.items():
        if accord_id not in gardes:
            db.delete(accord)
    db.commit()
    return verification.resume_sequence(db, sequence)
