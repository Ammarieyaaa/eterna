# Architecture

Voir le schéma et les deux parcours dans le [README](../README.md#architecture).

## Composants

| Composant | Rôle |
|---|---|
| Interface (Next.js) | Dépôt, relecture, recherche, obtention d'une séquence. |
| API (FastAPI) | Comptes, droits, archives, séquences, recherche, licences. |
| Worker | Traitements longs : restauration, transcription, découpage, embeddings, fiches. |
| PostgreSQL + pgvector | Données et recherche vectorielle. |
| MinIO | Originaux (écriture unique) et couches dérivées. |
| Redis | File de tâches. |

## Modèle de données prévu

- `utilisateur` : compte et rôle.
- `archive` : fichier original, empreinte, propriétaire, visibilité.
- `sequence` : début, fin, locuteur, résumé, vecteur.
- `transcription` : texte, langue, état de relecture.
- `fiche_droits` : titulaires, conditions, prix, état de validation.
- `licence` : qui a obtenu quelle séquence, quand, à quelles conditions.
- `journal` : trace des dépôts, validations et accès.

_À compléter au fil du développement._
