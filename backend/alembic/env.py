"""Environnement Alembic : lit DATABASE_URL et utilise les modèles d'Eterna."""

import os
from logging.config import fileConfig

from sqlalchemy import create_engine, pool

from alembic import context
from app.core.config import settings
from app.models import Base

config = context.config
if config.config_file_name is not None:
    # Ne pas éteindre les loggers de l'application (mesures, courriels) quand les migrations
    # tournent dans le même processus (tests).
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def url_base() -> str:
    """URL de la base : option -x url=…, sinon DATABASE_URL, sinon le fichier .env."""
    url = context.get_x_argument(as_dictionary=True).get("url")
    url = url or os.environ.get("DATABASE_URL") or settings.database_url
    if not url:
        raise RuntimeError(
            "DATABASE_URL n'est pas définie : impossible de lancer la migration."
        )
    return url


def migrer_hors_ligne() -> None:
    """Produit le SQL sans se connecter (alembic upgrade head --sql)."""
    context.configure(
        url=url_base(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def migrer_en_ligne() -> None:
    connexion = config.attributes.get("connection")
    if connexion is not None:
        # Connexion fournie par les tests (conftest.py).
        context.configure(connection=connexion, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()
        return

    moteur = create_engine(url_base(), poolclass=pool.NullPool)
    with moteur.connect() as connexion:
        context.configure(connection=connexion, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    migrer_hors_ligne()
else:
    migrer_en_ligne()
