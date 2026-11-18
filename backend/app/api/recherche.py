"""Routes publiques de recherche (B1, B2)."""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.limiter import limiter
from app.services import recherche as service

router = APIRouter(prefix="/recherche", tags=["recherche"])


@router.get("")
@limiter.limit("30/minute")
def rechercher(
    request: Request,
    q: Annotated[str, Query(min_length=1, max_length=300)],
    db: Annotated[Session, Depends(get_db)],
    usage: Literal["documentaire", "education", "reseaux"] | None = None,
    region: str | None = None,
    langue: Annotated[str | None, Query(max_length=10)] = None,
    de: Annotated[int | None, Query(ge=1800, le=2100)] = None,
    a: Annotated[int | None, Query(ge=1800, le=2100)] = None,
    archive: uuid.UUID | None = None,
    page: Annotated[int, Query(ge=1, le=500)] = 1,
) -> dict:
    """Séquences visibles les plus proches du sens de `q`, avec « pourquoi ce résultat »."""
    if not q.strip():
        raise HTTPException(422, "La recherche est vide.")
    if region is not None and region not in service.REGIONS:
        raise HTTPException(422, f"Région inconnue : {region}")
    if de is not None and a is not None and de > a:
        raise HTTPException(422, "L'année de début est après l'année de fin.")
    resultat = service.rechercher(
        db,
        q,
        service.Filtres(
            usage=usage, region=region, langue=langue, de=de, a=a, archive=archive
        ),
        page=page,
    )
    return {
        "resultats": resultat.resultats,
        "total": resultat.total,
        "page": resultat.page,
        "par_page": resultat.par_page,
    }


@router.get("/recentes")
def recentes(
    db: Annotated[Session, Depends(get_db)],
    limite: Annotated[int, Query(ge=1, le=12)] = 3,
) -> list[dict]:
    """Dernières séquences visibles (« Ajoutées cette semaine »)."""
    return service.recentes(db, limite)


@router.get("/regions")
def regions() -> list[str]:
    """Régions proposées dans les filtres et dans « Explorer les archives »."""
    return list(service.REGIONS)
