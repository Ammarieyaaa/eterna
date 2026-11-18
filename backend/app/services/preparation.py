"""Étapes de préparation d'une archive, partagées par l'API (C3, C4) et le worker.

Règle 8 : l'archiveur choisit au dépôt ce que fait l'IA. Seules les étapes cochées
tournent ; la vérification de l'original, l'extraction du son, la transcription et
l'indexation sont toujours faites (sans elles, rien ne peut être relu ni retrouvé).
"""

from __future__ import annotations

from pydantic import BaseModel, Field, field_validator

# Ordre d'exécution, et libellé affiché à l'archiveur (écran C4).
ETAPES: dict[str, str] = {
    "verification": "Copie de sécurité vérifiée",
    "audio": "Extraction du son",
    "restauration": "Restauration de l'image et du son",
    "transcription": "Transcription",
    "decoupage": "Découpage en séquences",
    "sous_titres": "Sous-titres traduits",
    "titres": "Titres et descriptions proposés",
    "prix": "Prix proposés",
    "indexation": "Indexation pour la recherche",
}
TOUJOURS = ("verification", "audio", "transcription", "indexation")


class OptionsIA(BaseModel):
    """Ce que l'archiveur demande à l'IA (formulaire C3). Restauration décochée."""

    sequences: bool = True
    sous_titres: bool = True
    langues_sous_titres: list[str] = Field(default_factory=lambda: ["fr"])
    titres: bool = True
    prix: bool = True
    restauration: bool = False

    @field_validator("langues_sous_titres")
    @classmethod
    def langues_valides(cls, valeur: list[str]) -> list[str]:
        propres = [v.strip().lower() for v in valeur if v.strip()]
        if any(len(v) > 10 for v in propres):
            raise ValueError("Code de langue trop long.")
        return list(dict.fromkeys(propres))


def etapes_prevues(options: OptionsIA) -> list[str]:
    """Étapes à exécuter, dans l'ordre, selon les options cochées."""
    choisies = {
        "restauration": options.restauration,
        "decoupage": options.sequences,
        "sous_titres": options.sous_titres and bool(options.langues_sous_titres),
        "titres": options.titres,
        "prix": options.prix,
    }
    return [e for e in ETAPES if e in TOUJOURS or choisies.get(e, False)]
