"""Point d'entrée de l'API Eterna."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.admin import router as admin_router
from app.api.admin_gestion import router as admin_gestion_router
from app.api.archives import router as archives_router
from app.api.archiveur import router as archiveur_router
from app.api.compte_parametres import router as compte_parametres_router
from app.api.comptes import router as comptes_router
from app.api.contact import router as contact_router
from app.api.favoris import router as favoris_router
from app.api.fiches_culturelles import router as fiches_culturelles_router
from app.api.fiches_culturelles import routeur_verification
from app.api.licences import router as licences_router
from app.api.licences import routeur_factures, routeur_paiements
from app.api.recherche import router as recherche_router
from app.api.sequences import router as sequences_router
from app.api.signalements import router as signalements_router
from app.api.telechargement import router as telechargement_router
from app.core.config import settings
from app.core.limiter import limiter
from app.services.traductions import langue_de, traduire_detail

# En ligne, la carte de toutes les routes (admin compris) n'est pas publiée.
app = FastAPI(
    title="Eterna",
    version="0.1.0",
    docs_url=None if settings.cookie_secure else "/docs",
    redoc_url=None if settings.cookie_secure else "/redoc",
    openapi_url=None if settings.cookie_secure else "/openapi.json",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.exception_handler(StarletteHTTPException)
async def erreur_traduite(
    request: Request, erreur: StarletteHTTPException
) -> JSONResponse:
    """Le message d'erreur dans la langue du site (cookie « eterna-langue »).

    L'original, en français, reste dans `detail_fr` : l'interface s'en sert pour
    reconnaître un cas précis quelle que soit la langue affichée.
    """
    detail = erreur.detail
    corps: dict = {"detail": traduire_detail(detail, langue_de(request.cookies))}
    if isinstance(detail, str):
        corps["detail_fr"] = detail
    elif isinstance(detail, dict) and isinstance(detail.get("message"), str):
        corps["detail_fr"] = detail["message"]
    return JSONResponse(
        corps, status_code=erreur.status_code, headers=getattr(erreur, "headers", None)
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.liste_origines,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health")
def health() -> dict[str, str]:
    """Indique que l'API répond."""
    return {"statut": "ok"}


# Routeurs de l'application
app.include_router(comptes_router)
app.include_router(archives_router)
app.include_router(sequences_router)
app.include_router(fiches_culturelles_router)
app.include_router(routeur_verification)
app.include_router(signalements_router)
app.include_router(admin_router)
app.include_router(recherche_router)
app.include_router(licences_router)
app.include_router(telechargement_router)
app.include_router(routeur_factures)
app.include_router(routeur_paiements)
app.include_router(favoris_router)
app.include_router(archiveur_router)
app.include_router(contact_router)
app.include_router(compte_parametres_router)
app.include_router(admin_gestion_router)

# Alias avec préfixe /api pour les appels directs sans proxy
app.include_router(comptes_router, prefix="/api")
app.include_router(archives_router, prefix="/api")
app.include_router(sequences_router, prefix="/api")
app.include_router(fiches_culturelles_router, prefix="/api")
app.include_router(routeur_verification, prefix="/api")
app.include_router(signalements_router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(recherche_router, prefix="/api")
app.include_router(licences_router, prefix="/api")
app.include_router(telechargement_router, prefix="/api")
app.include_router(routeur_factures, prefix="/api")
app.include_router(routeur_paiements, prefix="/api")
app.include_router(favoris_router, prefix="/api")
app.include_router(archiveur_router, prefix="/api")
app.include_router(contact_router, prefix="/api")
app.include_router(compte_parametres_router, prefix="/api")
app.include_router(admin_gestion_router, prefix="/api")
