"""Point d'entrée de l'API Eterna."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api import recherche, sequences
from app.core.config import settings
from app.core.limites import limiteur

app = FastAPI(title="Eterna", version="0.1.0")

app.state.limiter = limiteur
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.liste_origines,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.get("/health")
def health() -> dict[str, str]:
    """Indique que l'API répond."""
    return {"statut": "ok"}


app.include_router(recherche.router)
app.include_router(sequences.router)
# Restent à brancher : archives, licences, comptes.
