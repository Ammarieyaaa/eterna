"""Base de test : migrations Alembic appliquées une fois, puis une transaction par test.

Les tests qui demandent `db` ont besoin d'un PostgreSQL avec pgvector :

    docker compose up -d db
    export TEST_DATABASE_URL=postgresql+psycopg://eterna:<mot de passe>@localhost:5432/eterna

(à défaut, DATABASE_URL est utilisée). Chaque test est annulé à la fin : la base
n'est pas modifiée, mais `alembic upgrade head` y est lancé au démarrage.
Sans base joignable, ces tests sont ignorés avec un message clair.
"""

import os
from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic.command import upgrade as appliquer_migrations
from alembic.config import Config
from sqlalchemy import Engine, create_engine
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

DOSSIER_BACKEND = Path(__file__).resolve().parent.parent


def _url_test() -> str | None:
    return os.environ.get("TEST_DATABASE_URL") or os.environ.get("DATABASE_URL")


@pytest.fixture(scope="session")
def moteur() -> Iterator[Engine]:
    url = _url_test()
    if not url:
        pytest.skip(
            "TEST_DATABASE_URL n'est pas définie : tests de base de données ignorés."
        )
    moteur = create_engine(url, connect_args={"options": "-c timezone=UTC"})
    try:
        with moteur.connect():
            pass
    except OperationalError as erreur:
        pytest.skip(f"Base de test injoignable ({url.split('@')[-1]}) : {erreur.orig}")

    config = Config(str(DOSSIER_BACKEND / "alembic.ini"))
    with moteur.begin() as connexion:
        config.attributes["connection"] = connexion
        appliquer_migrations(config, "head")

    yield moteur
    moteur.dispose()


@pytest.fixture
def db(moteur: Engine) -> Iterator[Session]:
    """Session dans une transaction annulée à la fin du test."""
    connexion = moteur.connect()
    transaction = connexion.begin()
    session = Session(bind=connexion, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connexion.close()
