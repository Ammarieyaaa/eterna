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

## Modèle de données

Les modèles SQLAlchemy sont dans `backend/app/models/` (un fichier par domaine) et sont
partagés par l'API et le worker. Le schéma est créé par Alembic
(`backend/alembic/versions/0001_initial.py`).

Conventions : identifiants UUID (`gen_random_uuid()`), dates `timestamptz` en UTC,
montants en **millimes** (`bigint`, 90 DT = `90000`, jamais de réel pour l'argent),
valeurs de statut contrôlées par des contraintes `CHECK`.

| Fichier | Tables |
|---|---|
| `comptes.py` | `utilisateur` (rôle `createur`, `archiveur`, `admin`), `session` (empreinte du jeton) |
| `archives.py` | `archive` (original, empreinte SHA-256, statut, options IA, droits), `tache_preparation` |
| `sequences.py` | `sequence` (bornes, fiche, validations, prix), `segment` (transcription + `vector(768)`), `sous_titre`, `accord_personne` |
| `licences.py` | `licence` (`ETR-AAAA-NNNNN`, parts archiveur / Eterna), `paiement`, `demande_education`, `favori`, `facture` |
| `signalements.py` | `demande_retrait`, `signalement` |
| `signatures.py` | `attestation` (signature de l'archiveur, règle 9) |
| `journal.py` | `journal` (immuable, chaîne d'empreintes) |

```mermaid
erDiagram
    utilisateur ||--o{ session : "se connecte"
    utilisateur ||--o{ archive : "dépose"
    archive ||--o{ tache_preparation : "préparée par"
    archive ||--o{ sequence : "découpée en"
    archive ||--o{ attestation : "signée par"
    sequence ||--o{ segment : "transcrite en"
    sequence ||--o{ sous_titre : "sous-titrée"
    sequence ||--o{ accord_personne : "personnes filmées"
    sequence ||--o{ demande_retrait : "visée par"
    sequence ||--o{ signalement : "visée par"
    sequence ||--o{ licence : "sous licence"
    sequence ||--o{ demande_education : "demandée"
    utilisateur ||--o{ licence : "obtient"
    utilisateur ||--o{ favori : "garde"
    sequence ||--o{ favori : ""
    licence ||--o{ paiement : "réglée par"
    licence ||--o{ facture : "facturée"

    archive {
        uuid id
        uuid proprietaire_id
        text statut "depose | en_preparation | a_verifier | publiee | bloquee"
        bool droits_detenus
        text empreinte_sha256
    }
    sequence {
        uuid id
        uuid archive_id
        text statut "brouillon | publiee | bloquee"
        bigint prix_documentaire_millimes
    }
    segment {
        uuid id
        uuid sequence_id
        vector vecteur "768, index HNSW cosinus"
    }
    licence {
        text numero "ETR-AAAA-NNNNN"
        bigint prix_millimes
        bigint part_archiveur_millimes
        bigint part_eterna_millimes
    }
    journal {
        bigint id
        text action
        text empreinte_precedente
        text empreinte
    }
```

### Visibilité (règles 1 et 10)

La recherche ne lit jamais `sequence` directement mais la vue **`sequences_visibles`**.
Une séquence n'y figure que si :

- elle est `publiee` et son archive est `publiee` avec `droits_detenus` ;
- aucune demande de retrait n'est `a_decider` ou `retiree` (une demande bloque la séquence
  dès sa création) ;
- aucune personne filmée n'est sans accord (`accord_personne.statut` autre que `accord`).

### Journal immuable (règle 12)

- Un déclencheur `BEFORE UPDATE OR DELETE OR TRUNCATE ON journal` lève une exception :
  on ajoute, on n'efface jamais.
- `app.services.journal.ecrire(db, acteur, action, objet, details)` chaîne chaque ligne :
  `empreinte = sha256(empreinte_precedente + contenu)` (contenu JSON canonique, la
  première ligne part de 64 zéros). Un verrou de transaction empêche la chaîne de fourcher.
- `verifier_chaine(db)` renvoie la première ligne dont le contenu ou le lien ne correspond
  plus à son empreinte.
- Le journal n'a pas de clé étrangère : il ne bloque ni ne subit aucune suppression.

### Migrations

```bash
docker compose up -d db
cd backend
export DATABASE_URL=postgresql+psycopg://eterna:<mot de passe>@localhost:5432/eterna
alembic upgrade head
```

Les tests de base (`tests/test_journal.py`, `tests/test_visibilite.py`) lisent
`TEST_DATABASE_URL` (ou `DATABASE_URL`) et annulent chaque test dans une transaction.
