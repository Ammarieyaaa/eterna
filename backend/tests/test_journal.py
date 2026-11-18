"""Règle 12 : le journal ne peut pas être modifié, et toute altération se voit."""

import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.models import Journal
from app.services import journal
from app.services.journal import EMPREINTE_ORIGINE


def _trois_lignes(db: Session) -> list[Journal]:
    archive_id = uuid.uuid4()
    return [
        journal.ecrire(
            db, "systeme", "archive.deposee", ("archive", archive_id), {"taille": 12}
        ),
        journal.ecrire(db, "systeme", "archive.preparee", ("archive", archive_id)),
        journal.ecrire(
            db,
            "admin",
            "retrait.decide",
            ("sequence", uuid.uuid4()),
            {"statut": "retiree"},
        ),
    ]


@pytest.mark.parametrize(
    "requete",
    [
        "UPDATE journal SET action = 'falsifiee'",
        "DELETE FROM journal",
        "TRUNCATE journal",
    ],
    ids=["update", "delete", "truncate"],
)
def test_modification_refusee(db: Session, requete: str) -> None:
    journal.ecrire(db, "systeme", "test.ecriture")
    with pytest.raises(DBAPIError, match="Le journal est immuable"):
        db.execute(text(requete))


def test_chaine_valide(db: Session) -> None:
    lignes = _trois_lignes(db)

    assert journal.verifier_chaine(db) is None
    assert lignes[1].empreinte_precedente == lignes[0].empreinte
    assert lignes[2].empreinte_precedente == lignes[1].empreinte
    assert len({ligne.empreinte for ligne in lignes}) == len(lignes)


def test_chaine_detecte_contenu_modifie(db: Session) -> None:
    lignes = _trois_lignes(db)
    # On contourne le déclencheur (propriétaire de la table) pour simuler une falsification.
    db.execute(text("ALTER TABLE journal DISABLE TRIGGER journal_immuable"))
    db.execute(
        text("UPDATE journal SET details = '{\"taille\": 999}' WHERE id = :id"),
        {"id": lignes[0].id},
    )
    db.execute(text("ALTER TABLE journal ENABLE TRIGGER journal_immuable"))
    db.expire_all()

    incoherente = journal.verifier_chaine(db)
    assert incoherente is not None
    assert incoherente.id == lignes[0].id


def test_chaine_detecte_ligne_inseree(db: Session) -> None:
    _trois_lignes(db)
    db.add(
        Journal(
            acteur="intrus",
            action="ligne.forgee",
            details={},
            empreinte_precedente=EMPREINTE_ORIGINE,
            empreinte="f" * 64,
        )
    )
    db.flush()

    incoherente = journal.verifier_chaine(db)
    assert incoherente is not None
    assert incoherente.acteur == "intrus"
