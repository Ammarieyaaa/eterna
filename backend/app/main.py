"""Point d'entrée de l'API Eterna."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings

app = FastAPI(title="Eterna", version="0.1.0")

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


# Les routeurs seront branchés ici au fur et à mesure :
# archives, séquences, recherche, licences, comptes.
