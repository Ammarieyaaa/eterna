"""Sécurité : mots de passe, sessions, rôles et contrôle de propriété.

Règles éthiques :
- Règle 12 : traçabilité immuable ;
- Aucun mot de passe en clair en base ni dans les journaux.
"""

import hashlib
import secrets
import uuid
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from argon2 import PasswordHasher
from argon2.exceptions import (
    InvalidHashError,
    VerificationError,
    VerifyMismatchError,
)
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.models.archives import Archive
from app.models.base import maintenant_utc
from app.models.comptes import Session as SessionModel
from app.models.comptes import Utilisateur

NOM_COOKIE_SESSION = "eterna_session"
DUREE_SESSION_LONGUE_JOURS = 7
DUREE_SESSION_COURTE_HEURES = 24

_hasher = PasswordHasher()


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    """Hache un mot de passe avec Argon2. Jamais de mot de passe en clair."""
    return _hasher.hash(mot_de_passe)


def verifier_mot_de_passe(mot_de_passe_hash: str, mot_de_passe: str) -> bool:
    """Vérifie un mot de passe contre son empreinte Argon2."""
    try:
        return _hasher.verify(mot_de_passe_hash, mot_de_passe)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def generer_jeton_session() -> str:
    """Génère un jeton aléatoire cryptographiquement sûr pour la session."""
    return secrets.token_urlsafe(32)


def hacher_jeton(jeton: str) -> str:
    """Empreinte SHA-256 du jeton stockée en base (seule l'empreinte est persistée)."""
    return hashlib.sha256(jeton.encode("utf-8")).hexdigest()


def creer_session(
    db: Session, utilisateur_id: uuid.UUID, rester_connecte: bool = False
) -> tuple[SessionModel, str]:
    """Crée une session en base et renvoie l'objet session et le jeton en clair."""
    jeton = generer_jeton_session()
    jeton_hash = hacher_jeton(jeton)
    duree = (
        timedelta(days=DUREE_SESSION_LONGUE_JOURS)
        if rester_connecte
        else timedelta(hours=DUREE_SESSION_COURTE_HEURES)
    )
    expire_le = maintenant_utc() + duree

    session = SessionModel(
        jeton_hash=jeton_hash,
        utilisateur_id=utilisateur_id,
        expire_le=expire_le,
    )
    db.add(session)
    db.flush()
    return session, jeton


def poser_cookie_session(
    response: Response, jeton: str, rester_connecte: bool = False
) -> None:
    """Dépose le cookie de session sécurisé (HttpOnly, SameSite=Lax)."""
    max_age = DUREE_SESSION_LONGUE_JOURS * 24 * 3600 if rester_connecte else None
    response.set_cookie(
        key=NOM_COOKIE_SESSION,
        value=jeton,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=max_age,
        path="/",
    )


def supprimer_cookie_session(response: Response) -> None:
    """Supprime le cookie de session."""
    response.delete_cookie(
        key=NOM_COOKIE_SESSION,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )


def utilisateur_courant(request: Request, db: Session = Depends(get_db)) -> Utilisateur:
    """Dépendance FastAPI : récupère l'utilisateur actuellement connecté.

    Lève HTTP 401 si aucun jeton valide n'est fourni ou si la session a expiré.
    """
    jeton = request.cookies.get(NOM_COOKIE_SESSION)
    if not jeton:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            jeton = auth_header[7:].strip()

    if not jeton:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Non authentifié",
        )

    jeton_hash = hacher_jeton(jeton)
    session = db.scalar(
        select(SessionModel).where(
            SessionModel.jeton_hash == jeton_hash,
            SessionModel.expire_le > maintenant_utc(),
        )
    )
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalide ou expirée",
        )

    utilisateur = db.scalar(
        select(Utilisateur).where(Utilisateur.id == session.utilisateur_id)
    )
    if not utilisateur:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur introuvable",
        )

    return utilisateur


def exiger_role(*roles: str) -> Callable[..., Utilisateur]:
    """Dépendance FastAPI : vérifie que l'utilisateur possède un rôle autorisé.

    Un créateur qui tente d'accéder à une route archiveur reçoit HTTP 403.
    """

    def _verif(utilisateur: Utilisateur = Depends(utilisateur_courant)) -> Utilisateur:
        if utilisateur.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès interdit pour votre profil",
            )
        return utilisateur

    return _verif


def proprietaire_de(archive: Archive, utilisateur: Utilisateur | None = None) -> Any:
    """Vérifie la propriété d'une ressource archive.

    Un archiveur accédant à l'archive d'un autre reçoit HTTP 404 (pour ne pas
    révéler l'existence de la ressource). Un administrateur y a accès.

    Peut s'utiliser directement `proprietaire_de(archive, utilisateur)` ou comme
    fabrique de dépendance `Depends(proprietaire_de(archive))`.
    """
    if utilisateur is not None:
        if archive.proprietaire_id != utilisateur.id and utilisateur.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Archive introuvable",
            )
        return True

    def _dependance(user: Utilisateur = Depends(utilisateur_courant)) -> Archive:
        if archive.proprietaire_id != user.id and user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Archive introuvable",
            )
        return archive

    return _dependance


def exiger_proprietaire_archive(
    archive_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> Archive:
    """Dépendance FastAPI : charge une archive et valide les droits du propriétaire."""
    archive = db.scalar(select(Archive).where(Archive.id == archive_id))
    if not archive:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archive introuvable",
        )
    proprietaire_de(archive, utilisateur)
    return archive

import hashlib
import secrets
import uuid
from collections.abc import Callable
from datetime import timedelta
from typing import Any

from argon2 import PasswordHasher
from argon2.exceptions import (
    InvalidHashError,
    VerificationError,
    VerifyMismatchError,
)
from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.models.archives import Archive
from app.models.base import maintenant_utc
from app.models.comptes import Session as SessionModel
from app.models.comptes import Utilisateur

NOM_COOKIE_SESSION = "eterna_session"
DUREE_SESSION_LONGUE_JOURS = 7
DUREE_SESSION_COURTE_HEURES = 24

_hasher = PasswordHasher()


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    """Hache un mot de passe avec Argon2. Jamais de mot de passe en clair."""
    return _hasher.hash(mot_de_passe)


def verifier_mot_de_passe(mot_de_passe_hash: str, mot_de_passe: str) -> bool:
    """Vérifie un mot de passe contre son empreinte Argon2."""
    try:
        return _hasher.verify(mot_de_passe_hash, mot_de_passe)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def generer_jeton_session() -> str:
    """Génère un jeton aléatoire cryptographiquement sûr pour la session."""
    return secrets.token_urlsafe(32)


def hacher_jeton(jeton: str) -> str:
    """Empreinte SHA-256 du jeton stockée en base (seule l'empreinte est persistée)."""
    return hashlib.sha256(jeton.encode("utf-8")).hexdigest()


def creer_session(
    db: Session, utilisateur_id: uuid.UUID, rester_connecte: bool = False
) -> tuple[SessionModel, str]:
    """Crée une session en base et renvoie l'objet session et le jeton en clair."""
    jeton = generer_jeton_session()
    jeton_hash = hacher_jeton(jeton)
    duree = (
        timedelta(days=DUREE_SESSION_LONGUE_JOURS)
        if rester_connecte
        else timedelta(hours=DUREE_SESSION_COURTE_HEURES)
    )
    expire_le = maintenant_utc() + duree

    session = SessionModel(
        jeton_hash=jeton_hash,
        utilisateur_id=utilisateur_id,
        expire_le=expire_le,
    )
    db.add(session)
    db.flush()
    return session, jeton


def poser_cookie_session(
    response: Response, jeton: str, rester_connecte: bool = False
) -> None:
    """Dépose le cookie de session sécurisé (HttpOnly, SameSite=Lax)."""
    max_age = (
        DUREE_SESSION_LONGUE_JOURS * 24 * 3600 if rester_connecte else None
    )
    response.set_cookie(
        key=NOM_COOKIE_SESSION,
        value=jeton,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=max_age,
        path="/",
    )


def supprimer_cookie_session(response: Response) -> None:
    """Supprime le cookie de session."""
    response.delete_cookie(
        key=NOM_COOKIE_SESSION,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        path="/",
    )


def utilisateur_courant(
    request: Request, db: Session = Depends(get_db)
) -> Utilisateur:
    """Dépendance FastAPI : récupère l'utilisateur actuellement connecté.

    Lève HTTP 401 si aucun jeton valide n'est fourni ou si la session a expiré.
    """
    jeton = request.cookies.get(NOM_COOKIE_SESSION)
    if not jeton:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            jeton = auth_header[7:].strip()

    if not jeton:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Non authentifié",
        )

    jeton_hash = hacher_jeton(jeton)
    session = db.scalar(
        select(SessionModel).where(
            SessionModel.jeton_hash == jeton_hash,
            SessionModel.expire_le > maintenant_utc(),
        )
    )
    if not session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalide ou expirée",
        )

    utilisateur = db.scalar(
        select(Utilisateur).where(Utilisateur.id == session.utilisateur_id)
    )
    if not utilisateur:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Utilisateur introuvable",
        )

    return utilisateur


def exiger_role(*roles: str) -> Callable[..., Utilisateur]:
    """Dépendance FastAPI : vérifie que l'utilisateur possède un rôle autorisé.

    Un créateur qui tente d'accéder à une route archiveur reçoit HTTP 403.
    """

    def _verif(utilisateur: Utilisateur = Depends(utilisateur_courant)) -> Utilisateur:
        if utilisateur.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Accès interdit pour votre profil",
            )
        return utilisateur

    return _verif


def proprietaire_de(archive: Archive, utilisateur: Utilisateur | None = None) -> Any:
    """Vérifie la propriété d'une ressource archive.

    Un archiveur accédant à l'archive d'un autre reçoit HTTP 404 (pour ne pas
    révéler l'existence de la ressource). Un administrateur y a accès.

    Peut s'utiliser directement `proprietaire_de(archive, utilisateur)` ou comme
    fabrique de dépendance `Depends(proprietaire_de(archive))`.
    """
    if utilisateur is not None:
        if archive.proprietaire_id != utilisateur.id and utilisateur.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Archive introuvable",
            )
        return True

    def _dependance(user: Utilisateur = Depends(utilisateur_courant)) -> Archive:
        if archive.proprietaire_id != user.id and user.role != "admin":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Archive introuvable",
            )
        return archive

    return _dependance


def exiger_proprietaire_archive(
    archive_id: uuid.UUID,
    utilisateur: Utilisateur = Depends(utilisateur_courant),
    db: Session = Depends(get_db),
) -> Archive:
    """Dépendance FastAPI : charge une archive et valide les droits du propriétaire."""
    archive = db.scalar(select(Archive).where(Archive.id == archive_id))
    if not archive:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Archive introuvable",
        )
    proprietaire_de(archive, utilisateur)
    return archive
