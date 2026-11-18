"""Vectorisation multilingue partagée par l'API (requêtes) et le worker (passages).

Modèle E5 (`intfloat/multilingual-e5-base`, 768 dimensions) sur CPU :
- les passages indexés sont préfixés `passage: `, les recherches `query: ` (convention E5) ;
- les vecteurs sont normalisés : la distance cosinus de pgvector (`<=>`) les compare.

Règle 5 : le modèle est lu sur le disque (`local_files_only=True`). Le réseau ne sert
qu'une fois, avant toute archive : `python -m app.services.embeddings --telecharger`.
"""

from __future__ import annotations

import argparse
import math
from collections.abc import Sequence
from functools import lru_cache
from typing import Any, Protocol

from app.core.config import settings
from app.models.sequences import DIMENSION_VECTEUR

PREFIXE_PASSAGE = "passage: "
PREFIXE_REQUETE = "query: "


class ModeleVecteurs(Protocol):
    """Ce que l'on attend de `SentenceTransformer` (remplaçable dans les tests)."""

    def encode(self, textes: list[str], **options: Any) -> Any: ...


@lru_cache(maxsize=1)
def charger_modele(nom: str | None = None) -> ModeleVecteurs:
    """Charge le modèle une seule fois par processus, sans réseau."""
    from sentence_transformers import SentenceTransformer  # lourd : chargé au besoin

    return SentenceTransformer(
        nom or settings.embeddings_modele,
        device="cpu",
        cache_folder=settings.dossier_modeles,
        local_files_only=True,
    )


def _vectoriser(
    textes: Sequence[str], prefixe: str, modele: ModeleVecteurs | None
) -> list[list[float]]:
    if not textes:
        return []
    if settings.modeles_simules and modele is None:
        from app.services.simules import vecteur_simule  # test de bout en bout (CI-05)

        return [vecteur_simule(t) for t in textes]
    modele = modele or charger_modele()
    bruts = modele.encode(
        [prefixe + t.strip() for t in textes],
        normalize_embeddings=True,
        convert_to_numpy=True,
        batch_size=32,
        show_progress_bar=False,
    )
    vecteurs = [[float(x) for x in v] for v in bruts]
    for v in vecteurs:
        if len(v) != DIMENSION_VECTEUR:
            raise ValueError(
                f"Le modèle rend {len(v)} dimensions, la base en attend "
                f"{DIMENSION_VECTEUR} : vérifier EMBEDDINGS_MODELE."
            )
    return [_normaliser(v) for v in vecteurs]


def _normaliser(vecteur: list[float]) -> list[float]:
    """Norme 1, même si le modèle ne l'a pas garantie."""
    norme = math.sqrt(sum(x * x for x in vecteur))
    return vecteur if norme in (0.0, 1.0) else [x / norme for x in vecteur]


def vecteurs_passages(
    textes: Sequence[str], modele: ModeleVecteurs | None = None
) -> list[list[float]]:
    """Vecteurs des passages à indexer (préfixe `passage: `), par lots."""
    return _vectoriser(textes, PREFIXE_PASSAGE, modele)


def vecteur_passage(texte: str, modele: ModeleVecteurs | None = None) -> list[float]:
    return vecteurs_passages([texte], modele)[0]


def vecteur_requete(texte: str, modele: ModeleVecteurs | None = None) -> list[float]:
    """Vecteur d'une recherche en langage naturel (préfixe `query: `)."""
    return _vectoriser([texte], PREFIXE_REQUETE, modele)[0]


def telecharger_modele(nom: str | None = None) -> None:
    """Télécharge les poids une fois dans DOSSIER_MODELES (seul usage du réseau)."""
    from sentence_transformers import SentenceTransformer

    SentenceTransformer(
        nom or settings.embeddings_modele,
        device="cpu",
        cache_folder=settings.dossier_modeles,
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Vecteurs multilingues (E5), en local."
    )
    parser.add_argument("--telecharger", action="store_true")
    parser.add_argument("requete", nargs="?", help="afficher le début d'un vecteur")
    args = parser.parse_args()
    if args.telecharger:
        telecharger_modele()
        print(
            f"Modèle « {settings.embeddings_modele} » prêt dans {settings.dossier_modeles}."
        )
        return
    if not args.requete:
        parser.error("indiquer une requête, ou --telecharger")
    v = vecteur_requete(args.requete)
    print(f"{len(v)} dimensions : {[round(x, 4) for x in v[:6]]}…")


if __name__ == "__main__":
    main()
