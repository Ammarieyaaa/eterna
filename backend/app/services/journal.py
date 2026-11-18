"""Journal immuable : écriture chaînée et vérification (règle 12).

Chaque ligne porte `empreinte = sha256(empreinte_precedente + contenu)`, où `contenu`
est une sérialisation JSON canonique de la ligne. Modifier une ligne, en supprimer une
ou en insérer une au milieu casse la chaîne, et `verifier_chaine` le montre.
La base refuse en plus UPDATE, DELETE et TRUNCATE (déclencheur de la migration 0001).
"""

import hashlib
import json
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.models.base import maintenant_utc
from app.models.journal import Journal

# Empreinte « précédente » de la toute première ligne.
EMPREINTE_ORIGINE = "0" * 64

# Verrou de transaction : deux écritures simultanées ne peuvent pas partir
# de la même ligne précédente (la chaîne ne fourche jamais).
_VERROU_JOURNAL = 0x45544552  # « ETER »

# Un objet est soit un modèle (on lit `__tablename__` et `id`), soit un couple
# (type, identifiant), soit None.
Objet = Any


def _decrire_objet(objet: Objet) -> tuple[str | None, str | None]:
    if objet is None:
        return None, None
    if isinstance(objet, tuple):
        objet_type, objet_id = objet
        return objet_type, None if objet_id is None else str(objet_id)
    return objet.__tablename__, str(objet.id)


def _contenu(
    horodatage: datetime,
    acteur: str,
    action: str,
    objet_type: str | None,
    objet_id: str | None,
    details: dict[str, Any],
) -> str:
    """Sérialisation canonique : clés triées, horodatage UTC à la microseconde."""
    return json.dumps(
        {
            "horodatage": horodatage.astimezone(UTC).isoformat(timespec="microseconds"),
            "acteur": acteur,
            "action": action,
            "objet_type": objet_type,
            "objet_id": objet_id,
            "details": details,
        },
        sort_keys=True,
        ensure_ascii=False,
        separators=(",", ":"),
    )


def calculer_empreinte(empreinte_precedente: str, contenu: str) -> str:
    return hashlib.sha256((empreinte_precedente + contenu).encode("utf-8")).hexdigest()


def _empreinte_ligne(ligne: Journal) -> str:
    contenu = _contenu(
        ligne.horodatage,
        ligne.acteur,
        ligne.action,
        ligne.objet_type,
        ligne.objet_id,
        ligne.details,
    )
    return calculer_empreinte(ligne.empreinte_precedente, contenu)


def ecrire(
    db: Session,
    acteur: str,
    action: str,
    objet: Objet = None,
    details: dict[str, Any] | None = None,
) -> Journal:
    """Ajoute une ligne au journal, chaînée à la précédente.

    La ligne est écrite dans la transaction en cours : elle n'existe que si
    l'action journalisée est validée avec elle (`db.commit()` par l'appelant).
    """
    details = details or {}
    # Les détails doivent survivre à l'aller-retour JSONB sans changer d'empreinte.
    details = json.loads(json.dumps(details, ensure_ascii=False, default=str))
    objet_type, objet_id = _decrire_objet(objet)

    db.execute(text("SELECT pg_advisory_xact_lock(:cle)"), {"cle": _VERROU_JOURNAL})
    precedente = db.scalar(
        select(Journal.empreinte).order_by(Journal.id.desc()).limit(1)
    )
    empreinte_precedente = precedente or EMPREINTE_ORIGINE

    horodatage = maintenant_utc()
    contenu = _contenu(horodatage, acteur, action, objet_type, objet_id, details)
    ligne = Journal(
        horodatage=horodatage,
        acteur=str(acteur),
        action=action,
        objet_type=objet_type,
        objet_id=objet_id,
        details=details,
        empreinte_precedente=empreinte_precedente,
        empreinte=calculer_empreinte(empreinte_precedente, contenu),
    )
    db.add(ligne)
    db.flush()
    return ligne


def verifier_chaine(db: Session) -> Journal | None:
    """Parcourt le journal dans l'ordre ; renvoie la première ligne incohérente, ou None.

    Une ligne est incohérente si son contenu ne correspond plus à son empreinte,
    ou si elle ne pointe pas vers l'empreinte de la ligne qui la précède.
    """
    attendue = EMPREINTE_ORIGINE
    lignes = db.scalars(
        select(Journal).order_by(Journal.id).execution_options(yield_per=500)
    )
    for ligne in lignes:
        if (
            ligne.empreinte_precedente != attendue
            or _empreinte_ligne(ligne) != ligne.empreinte
        ):
            return ligne
        attendue = ligne.empreinte
    return None
