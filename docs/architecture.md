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
| Modèle de langue (`llm`, llama.cpp) | Qwen2.5-1.5B, en local : propose titres et descriptions. Joignable par le worker seul (réseau `modele`). |
| Caddy (`docker-compose.prod.yml`) | En ligne seulement : HTTPS automatique, seul service exposé (ports 80 et 443). |

Réseaux Docker : `facade` relie l'interface à l'API ; `donnees` relie la base, Redis,
MinIO, l'API et le worker ; `modele` relie le worker au modèle de langue, qui ne voit rien
d'autre. L'interface n'atteint donc ni la base ni les fichiers. Les ports publiés sont liés
à `127.0.0.1` ; le worker et le modèle de langue n'en publient aucun.

## Préparation d'une archive

Le worker (`worker/taches.py`) enchaîne les étapes de `app.services.preparation.ETAPES`.
Quatre tournent toujours ; les autres sont choisies par l'archiveur au dépôt (règle 8).

| Étape | Toujours ? | Code | Ce qu'elle produit |
|---|---|---|---|
| Copie de sécurité vérifiée | oui | `taches.etape_verification` | Empreinte SHA-256 de l'original recontrôlée |
| Extraction du son | oui | `taches.etape_audio` | Piste audio pour la transcription (FFmpeg) |
| Restauration | au choix | `pipelines/restauration.py` | Copie restaurée à part (débruitage, couleurs, volume) ; l'original ne change pas |
| Transcription | oui | `pipelines/transcription.py`, `transcription_linto.py` | Segments horodatés, « non relus » (Whisper ; LinTO pour la derja) |
| Découpage | au choix | `pipelines/decoupage.py` | Séquences aux plans, aux pauses et aux changements de sujet |
| Sous-titres | au choix | `pipelines/sous_titres.py` | Traductions M2M-100, via le français pour la derja |
| Titres | au choix | `pipelines/fiches.py` | Titres et descriptions proposés par le modèle local |
| Prix | au choix | `pipelines/prix.py` | Prix proposés par une formule transparente |
| Indexation | oui | `pipelines/embeddings.py` | Vecteurs `multilingual-e5-base` pour la recherche |

La fiche culturelle (`worker/fiche_culturelle.py`, `pipelines/fiche_culturelle.py`) ne fait
pas partie de la préparation : elle est calculée à la demande d'un créateur, à partir du
glossaire local `pipelines/glossaire_culturel.json`, sans modèle de langue.

## Modèle de données

Les modèles SQLAlchemy sont dans `backend/app/models/` (un fichier par domaine) et sont
partagés par l'API et le worker. Le schéma est créé par Alembic
(`backend/alembic/versions/`, de `0001_initial.py` à `0014_validation_fiche_culturelle.py`).

Conventions : identifiants UUID (`gen_random_uuid()`), dates `timestamptz` en UTC,
montants en **millimes** (`bigint`, 90 DT = `90000`, jamais de réel pour l'argent),
valeurs de statut contrôlées par des contraintes `CHECK`.

| Fichier | Tables |
|---|---|
| `comptes.py` | `utilisateur` (rôle `createur`, `archiveur`, `admin`), `session` (empreinte du jeton), `jeton_reinitialisation` (mot de passe oublié) |
| `archives.py` | `archive` (original, empreinte SHA-256, statut, options IA, droits), `tache_preparation` |
| `sequences.py` | `sequence` (bornes, fiche, validations, prix), `segment` (transcription + `vector(768)`), `sous_titre`, `accord_personne` |
| `licences.py` | `licence` (`ETR-AAAA-NNNNN`, parts archiveur / Eterna), `paiement`, `demande_education`, `favori`, `facture`, `virement` (versements aux archiveurs) |
| `fiches_culturelles.py` | `fiche_culturelle` (repères sourcés, validation de l'archiveur) |
| `contact.py` | `message_contact` |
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
