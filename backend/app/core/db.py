"""Connexion à PostgreSQL : moteur SQLAlchemy 2 (psycopg), sessions et dépendance FastAPI."""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

# Sans DATABASE_URL, l'URL vide reste valide : aucune connexion n'est ouverte à l'import.
moteur = create_engine(
    settings.database_url or "postgresql+psycopg://",
    pool_pre_ping=True,
    # Toutes les dates sont lues et écrites en UTC.
    connect_args={"options": "-c timezone=UTC"},
)

SessionLocal = sessionmaker(bind=moteur, autoflush=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    """Dépendance FastAPI : une session par requête, toujours fermée."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
