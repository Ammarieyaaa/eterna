"""Routes des archives : dépôt (C3), liste (C2), préparation (C4), vérification (C5 à
C9) et signature (C10).

Réservées aux archiveurs ; un archiveur ne voit que ses propres archives (404 sinon).
"""

import json
import uuid
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Any

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile,
    status,
)
from fastapi.responses import Response
from pydantic import ValidationError
from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.limiter import limiter
from app.core.security import (
    exiger_proprietaire_archive,
    exiger_role,
    utilisateur_courant,
)
from app.models import (
    Archive,
    Attestation,
    Licence,
    Sequence,
    TachePreparation,
    Utilisateur,
)
from app.schemas.archives import (
    ArchiveResume,
    DemandeFusion,
    DemandeSignature,
    DemandeValidation,
    EtapePreparation,
    Preparation,
)
from app.services import journal, signature, stockage, verification
from app.services.preparation import ETAPES, OptionsIA, etapes_prevues

router = APIRouter(prefix="/archives", tags=["archives"])

FILE_TACHES = "eterna"
# Chemin de la tâche dans le worker (importée par son nom : l'API n'embarque pas le worker).
TACHE_PREPARER = "taches.preparer_archive"
MAX_FORMULAIRES = 20

archiveur = exiger_role("archiveur")


def file_preparation() -> Any:
    """File RQ du worker. Remplacée par une file simulée dans les tests."""
    from redis import Redis
    from rq import Queue

    return Queue(FILE_TACHES, connection=Redis.from_url(settings.redis_url))


def _langues(texte: str | None) -> list[str]:
    return list(
        dict.fromkeys(v.strip().lower() for v in (texte or "").split(",") if v.strip())
    )[:10]


def _options(texte: str | None) -> OptionsIA:
    try:
        return OptionsIA.model_validate(json.loads(texte or "{}"))
    except (ValueError, ValidationError):
        raise HTTPException(422, "Les options de l'IA sont illisibles.") from None


@router.post("", status_code=status.HTTP_201_CREATED, response_model=ArchiveResume)
@limiter.limit("20/hour")
def deposer(
    request: Request,
    fichier: Annotated[UploadFile, File(description="Vidéo ou enregistrement audio")],
    titre: Annotated[str, Form(min_length=1, max_length=300)],
    conditions_acceptees: Annotated[bool, Form()],
    utilisateur: Annotated[Utilisateur, Depends(archiveur)],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[Any, Depends(file_preparation)],
    annee: Annotated[int | None, Form(ge=1880, le=2100)] = None,
    lieu: Annotated[str | None, Form(max_length=200)] = None,
    langues: Annotated[
        str | None, Form(description="Codes séparés par des virgules")
    ] = None,
    description: Annotated[str | None, Form(max_length=5000)] = None,
    options: Annotated[str | None, Form(description="Options de l'IA, en JSON")] = None,
    droits_detenus: Annotated[bool, Form()] = False,
    accord_personnes: Annotated[bool, Form()] = False,
    education_gratuite: Annotated[bool, Form()] = True,
    formulaires_accord: Annotated[list[UploadFile] | None, File()] = None,
) -> Archive:
    """Dépose une archive : original intact, empreinte, options, puis préparation."""
    if not conditions_acceptees:
        raise HTTPException(422, "Vous devez accepter les conditions de dépôt.")
    options_ia = _options(options)
    formulaires = [f for f in (formulaires_accord or []) if f.filename]
    if len(formulaires) > MAX_FORMULAIRES:
        raise HTTPException(422, "Trop de formulaires d'accord (20 au plus).")
    # Chaque formulaire : 10 Mo au plus, vérifié avant de garder quoi que ce soit.
    if any((f.size or 0) > stockage.TAILLE_MAX_DOCUMENT for f in formulaires):
        raise HTTPException(413, "Un formulaire d'accord dépasse 10 Mo.")

    with stockage.dossier_temporaire() as dossier:
        try:
            verifie = stockage.verifier_fichier(
                fichier.file, fichier.filename, fichier.content_type, Path(dossier)
            )
        except stockage.FichierRefuse as refus:
            raise HTTPException(422, str(refus)) from None
        cle = stockage.deposer_original(verifie)

    archive_id = uuid.uuid4()
    cles_formulaires = [
        stockage.deposer_document(f.file, f.filename, f"accords/{archive_id}")
        for f in formulaires
    ]
    etapes = etapes_prevues(options_ia)
    archive = Archive(
        id=archive_id,
        proprietaire_id=utilisateur.id,
        titre=titre.strip(),
        annee=annee,
        lieu=lieu.strip() if lieu else None,
        langues=_langues(langues),
        description=description.strip() if description else None,
        cle_original=cle,
        empreinte_sha256=verifie.empreinte_sha256,
        duree_s=verifie.duree_s,
        statut="en_preparation",
        options_ia=options_ia.model_dump(),
        droits_detenus=droits_detenus,
        accord_personnes=accord_personnes,
        education_gratuite=education_gratuite,
    )
    db.add(archive)
    db.flush()
    db.add_all(TachePreparation(archive_id=archive.id, etape=e) for e in etapes)
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="archive.depot",
        objet=archive,
        details={
            "empreinte_sha256": verifie.empreinte_sha256,
            "taille_octets": verifie.taille,
            "duree_s": verifie.duree_s,
            "hauteur_px": verifie.hauteur_px,
            "etapes": etapes,
            "formulaires_accord": cles_formulaires,
            "droits_detenus": droits_detenus,
            "accord_personnes": accord_personnes,
            "education_gratuite": education_gratuite,
        },
    )
    db.commit()

    try:
        file.enqueue(TACHE_PREPARER, str(archive.id), job_timeout=6 * 3600)
    except (RedisError, OSError):
        premiere = db.scalars(
            select(TachePreparation).where(
                TachePreparation.archive_id == archive.id,
                TachePreparation.etape == etapes[0],
            )
        ).one()
        premiere.message = "La file de préparation est indisponible : réessayer."
        db.commit()
        raise HTTPException(
            503, "L'archive est enregistrée, mais sa préparation n'a pas pu démarrer."
        ) from None
    db.refresh(archive)
    return archive


@router.get("", response_model=list[ArchiveResume])
def mes_archives(
    utilisateur: Annotated[Utilisateur, Depends(archiveur)],
    db: Annotated[Session, Depends(get_db)],
    q: str | None = None,
) -> list[ArchiveResume]:
    """Archives de l'archiveur connecté, les plus récentes d'abord (C2)."""
    requete = select(Archive).where(Archive.proprietaire_id == utilisateur.id)
    if q and q.strip():
        terme = f"%{q.strip()}%"
        requete = requete.where(
            (Archive.titre.ilike(terme))
            | (Archive.lieu.ilike(terme))
            | (Archive.description.ilike(terme))
        )
    requete = requete.order_by(Archive.cree_le.desc())
    archives = list(db.scalars(requete))

    if not archives:
        return []

    archive_ids = [a.id for a in archives]
    stats_lignes = db.execute(
        select(
            Sequence.archive_id,
            func.count(Licence.id).label("total_licences"),
            func.coalesce(func.sum(Licence.part_archiveur_millimes), 0).label(
                "total_revenus"
            ),
        )
        .join(Licence, Licence.sequence_id == Sequence.id)
        .where(Sequence.archive_id.in_(archive_ids))
        .where(Licence.statut == "active")
        .group_by(Sequence.archive_id)
    ).all()
    stats_par_archive = {
        ligne.archive_id: (int(ligne.total_licences), int(ligne.total_revenus))
        for ligne in stats_lignes
    }

    resultats: list[ArchiveResume] = []
    for a in archives:
        licences, revenus = stats_par_archive.get(a.id, (0, 0))
        motif = None
        if a.statut == "bloquee":
            motif = (
                "accord manquant"
                if (not a.accord_personnes or not a.droits_detenus)
                else "droits ou accords manquants"
            )

        resultats.append(
            ArchiveResume(
                id=a.id,
                titre=a.titre,
                annee=a.annee,
                lieu=a.lieu,
                langues=a.langues,
                description=a.description,
                statut=a.statut,
                duree_s=a.duree_s,
                empreinte_sha256=a.empreinte_sha256,
                options_ia=a.options_ia,
                droits_detenus=a.droits_detenus,
                accord_personnes=a.accord_personnes,
                cree_le=a.cree_le,
                licences_vendues=licences,
                revenus_millimes=revenus,
                motif_blocage=motif,
            )
        )
    return resultats


@router.get("/{archive_id}", response_model=ArchiveResume)
def une_archive(
    archive: Annotated[Archive, Depends(exiger_proprietaire_archive)],
) -> Archive:
    return archive


@router.get("/{archive_id}/preparation", response_model=Preparation)
def preparation(
    archive: Annotated[Archive, Depends(exiger_proprietaire_archive)],
    db: Annotated[Session, Depends(get_db)],
) -> Preparation:
    """Chaque étape choisie et sa progression, dans l'ordre (écran C4)."""
    taches = {
        t.etape: t
        for t in db.scalars(
            select(TachePreparation).where(TachePreparation.archive_id == archive.id)
        )
    }
    etapes = [
        EtapePreparation(
            etape=e,
            libelle=ETAPES[e],
            statut=taches[e].statut,
            progression=taches[e].progression,
            message=taches[e].message,
        )
        for e in ETAPES
        if e in taches
    ]
    progression = (
        round(sum(e.progression for e in etapes) / len(etapes)) if etapes else 0
    )
    return Preparation(
        archive_id=archive.id,
        statut_archive=archive.statut,
        progression=progression,
        etapes=etapes,
    )


@router.post("/{archive_id}/relancer", response_model=Preparation)
@limiter.limit("10/hour")
def relancer_preparation(
    request: Request,
    archive: Annotated[Archive, Depends(exiger_proprietaire_archive)],
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
    file: Annotated[Any, Depends(file_preparation)],
) -> Preparation:
    """Relance les étapes échouées (C4). Les étapes terminées ne sont pas refaites."""
    if archive.proprietaire_id != utilisateur.id:
        raise HTTPException(404, "Archive introuvable")
    if archive.statut != "en_preparation":
        raise HTTPException(409, "Cette archive n'est plus en préparation.")
    echouees = list(
        db.scalars(
            select(TachePreparation).where(
                TachePreparation.archive_id == archive.id,
                TachePreparation.statut == "echouee",
            )
        )
    )
    if not echouees:
        raise HTTPException(
            409, "Aucune étape n'a échoué : la préparation suit son cours."
        )
    for tache in echouees:
        tache.statut, tache.progression, tache.message = "en_attente", 0, None
    journal.ecrire(
        db,
        acteur=str(utilisateur.id),
        action="archive.relance",
        objet=archive,
        details={"etapes": sorted(t.etape for t in echouees)},
    )
    db.commit()
    try:
        file.enqueue(TACHE_PREPARER, str(archive.id), job_timeout=6 * 3600)
    except (RedisError, OSError):
        raise HTTPException(
            503, "La file de préparation est indisponible. Réessayez dans un instant."
        ) from None
    return preparation(archive, db)


# --- Vérification et signature (P-07) ------------------------------------------------


def archive_de_l_archiveur(
    archive: Annotated[Archive, Depends(exiger_proprietaire_archive)],
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
) -> Archive:
    """Seul le propriétaire vérifie et signe (pas même l'équipe Eterna)."""
    if archive.proprietaire_id != utilisateur.id:
        raise HTTPException(404, "Archive introuvable")
    return archive


@lru_cache(maxsize=1)
def _magasin_redis() -> signature.MagasinRedis:
    return signature.MagasinRedis(settings.redis_url)


def magasin_codes() -> signature.MagasinCodes:
    """Codes de signature (Redis). Remplacé par un magasin en mémoire dans les tests."""
    return _magasin_redis()


def _conflit(erreur: Exception) -> HTTPException:
    return HTTPException(409, str(erreur))


@router.get("/{archive_id}/sequences")
def sequences_a_verifier(
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    db: Annotated[Session, Depends(get_db)],
) -> list[dict]:
    """Séquences proposées par l'IA, avec leurs validations et accords (C5 à C9)."""
    return [
        verification.resume_sequence(db, s)
        for s in verification.sequences_de(db, archive.id)
    ]


@router.get("/{archive_id}/verification")
def etat_verification(
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Fil d'étapes : chaque étape, si elle est requise et si elle est validée."""
    etapes = verification.etat(db, archive)
    return {
        "archive_id": str(archive.id),
        "statut_archive": archive.statut,
        "etapes": [e.__dict__ for e in etapes],
        "signature_possible": archive.statut == "a_verifier"
        and all(e.validee for e in etapes if e.requise),
    }


@router.post("/{archive_id}/verification")
def valider_etapes(
    demande: DemandeValidation,
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Valide des étapes pour toute l'archive (écrans C5 à C9, ou cases de C10)."""
    try:
        verification.valider(db, archive, demande.etapes, utilisateur)
    except verification.VerificationImpossible as erreur:
        raise _conflit(erreur) from None
    except ValueError as erreur:
        raise HTTPException(422, str(erreur)) from None
    db.commit()
    return etat_verification(archive, db)


@router.post("/{archive_id}/sequences/fusion")
def fusionner_sequences(
    demande: DemandeFusion,
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Fusionne deux séquences voisines (C5) ; la séquence obtenue est à revalider."""
    try:
        fusionnee = verification.fusionner(db, archive, demande.ids)
    except verification.VerificationImpossible as erreur:
        raise _conflit(erreur) from None
    db.commit()
    return verification.resume_sequence(db, fusionnee)


@router.post("/{archive_id}/signature/code", status_code=status.HTTP_201_CREATED)
# Par heure aussi : chaque code redonne 5 essais, et chaque envoi est un e-mail.
@limiter.limit("5/minute;20/hour")
def demander_code(
    request: Request,
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    magasin: Annotated[Any, Depends(magasin_codes)],
) -> dict:
    """Code à 6 chiffres (10 min, 5 essais), envoyé par e-mail si SMTP est configuré ;
    sinon, en MODE_DEMO seulement, renvoyé ici (code simulé)."""
    try:
        envoi = signature.envoyer_code(magasin, archive, utilisateur)
    except signature.SignatureImpossible as erreur:
        raise HTTPException(503, str(erreur)) from None
    return {
        "expire_dans_s": envoi.expire_dans_s,
        "mode_demo": envoi.mode_demo,
        "envoye_a": envoi.envoye_a,
        "code": envoi.code,
        "message": "Mode démo : code simulé" if envoi.mode_demo else None,
    }


@router.post("/{archive_id}/signature", status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
def signer_et_publier(
    request: Request,
    demande: DemandeSignature,
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    magasin: Annotated[Any, Depends(magasin_codes)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Signe et publie (règle 9) : la seule route qui rend des séquences visibles."""
    try:
        attestation = signature.signer(
            db,
            magasin,
            archive,
            utilisateur,
            certifie=demande.certifie,
            nom_complet=demande.nom_complet,
            code=demande.code,
        )
    except signature.SignatureImpossible as erreur:
        raise HTTPException(
            409, {"message": str(erreur), "etapes_manquantes": erreur.etapes}
        ) from None
    except signature.TropDEssais as erreur:
        raise HTTPException(429, str(erreur)) from None
    except signature.CodeRefuse as erreur:
        raise HTTPException(400, str(erreur)) from None
    db.commit()
    return {
        "attestation_id": str(attestation.id),
        "signe_le": attestation.signe_le.isoformat(),
        "texte_engagement": attestation.texte_engagement,
        "recapitulatif": attestation.recapitulatif,
        "empreinte_sha256": attestation.empreinte_sha256,
    }


# --- Archive publiée (C11) -----------------------------------------------------------


def _attestation_de(db: Session, archive: Archive) -> Attestation:
    """Dernière attestation de l'archive ; 404 tant qu'elle n'est pas signée (règle 9)."""
    attestation = db.scalar(
        select(Attestation)
        .where(Attestation.archive_id == archive.id)
        .order_by(Attestation.signe_le.desc())
        .limit(1)
    )
    if attestation is None:
        raise HTTPException(404, "Cette archive n'a pas encore été signée.")
    return attestation


def _bloquees(db: Session, archive: Archive) -> list[dict]:
    """Séquences bloquées aujourd'hui, avec leur motif et les accords qui manquent."""
    lignes = []
    for sequence in verification.sequences_de(db, archive.id):
        if sequence.statut != "bloquee":
            continue
        resume = verification.resume_sequence(db, sequence)
        lignes.append(
            {
                "id": resume["id"],
                "numero": sequence.numero,
                "titre": sequence.titre,
                "motif": sequence.motif_blocage,
                "accords_manquants": [
                    {"description": a["description"], "statut": a["statut"]}
                    for a in resume["accords"]
                    if a["statut"] != "accord"
                ],
            }
        )
    return lignes


@router.get("/{archive_id}/attestation")
def attestation_de_l_archive(
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    db: Annotated[Session, Depends(get_db)],
) -> dict:
    """Preuve de signature et état de la publication (C11).

    Lecture seule : l'attestation est créée par la signature (C10) et n'est jamais
    modifiée (règle 12). `intacte` dit si son empreinte correspond toujours au
    récapitulatif signé.
    """
    attestation = _attestation_de(db, archive)
    publiees = db.scalar(
        select(func.count())
        .select_from(Sequence)
        .where(Sequence.archive_id == archive.id, Sequence.statut == "publiee")
    )
    return {
        "attestation_id": str(attestation.id),
        "archive": {"id": str(archive.id), "titre": archive.titre},
        "nom_complet": attestation.nom_complet,
        "signe_le": attestation.signe_le.isoformat(),
        "empreinte_sha256": attestation.empreinte_sha256,
        "intacte": signature.attestation_intacte(attestation),
        "sequences_publiees": publiees or 0,
        "sequences_bloquees": _bloquees(db, archive),
    }


@router.get("/{archive_id}/attestation.pdf")
def attestation_signee_pdf(
    archive: Annotated[Archive, Depends(archive_de_l_archiveur)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    """Attestation signée en PDF, à garder (C11)."""
    from app.services.pdf import REPORTLAB_DISPONIBLE, generer_attestation_signature

    if not REPORTLAB_DISPONIBLE:
        raise HTTPException(
            503, "La génération de PDF n'est pas disponible (reportlab manquant)."
        )
    attestation = _attestation_de(db, archive)
    recap = attestation.recapitulatif or {}
    bloquees = [
        f"Séquence {b['numero']} : {b['motif'] or 'bloquée'}"
        for b in _bloquees(db, archive)
    ]
    octets = generer_attestation_signature(
        titre_archive=archive.titre,
        nom_signataire=attestation.nom_complet,
        signe_le=attestation.signe_le,
        texte_engagement=attestation.texte_engagement,
        publiees=len(recap.get("sequences_publiees", [])),
        bloquees=bloquees,
        empreinte_sha256=attestation.empreinte_sha256,
        empreinte_original_sha256=archive.empreinte_sha256,
    )
    return Response(
        content=octets,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="attestation-{archive.id}.pdf"'
        },
    )
