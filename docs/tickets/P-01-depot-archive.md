---
id: P-01
ordre: 10
titre: Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur
type: feat
domaine: Pipeline IA
labels: prototype, back, ia
priorite: P0
branche: feat/P-01-depot-archive
depend_de: S-01, S-02
taille: M
maquette: 
figma: 
issue: 45
---

# [P-01] Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | M (½ à 1 jour) | `feat/P-01-depot-archive` |

**Dépend de** : S-01 (Modèle de données, migrations et journal immuable), S-02 (Comptes, sessions et rôles (créateur, archiveur, admin))  
**Débloque** : P-02, C3, C1, C2

## Pourquoi

Première étape du pipeline et de la démo. L'original est gardé tel quel (empreinte SHA-256, écriture unique) et l'archiveur choisit ce que l'IA prépare. Ces deux promesses sont au cœur du pitch éthique.

## Ce qu'il faut faire

1. `backend/app/services/stockage.py` : client S3 (boto3 vers MinIO) ; bucket `originaux` avec versioning et object lock si disponible (sinon politique sans suppression) ; bucket `derives`. `deposer_original(flux)` écrit en streaming et calcule le SHA-256 au passage ; le nom du fichier est un UUID généré côté serveur. `lien_signe(cle, duree)` utilise `LIEN_SIGNE_DUREE_SECONDES`.
2. Vérifications avant toute tâche : extension et type MIME autorisés (mp4, mov, mkv, avi, webm, mp3, wav, m4a), taille ≤ `TAILLE_MAX_ENVOI_MO` (4 Go dans la maquette), `ffprobe` (durée lisible, au moins une piste audio). Sinon 422 avec un message en français.
3. `POST /archives` (multipart, archiveur seulement) : fichier, titre, année, lieu, langues parlées, description ; options de l'IA (`sequences`, `sous_titres` et leurs langues, `titres`, `prix`, `restauration` décochée par défaut) ; `droits_detenus`, `accord_personnes`, formulaires d'accord (fichiers) ; conditions de dépôt acceptées (obligatoire). Crée l'archive (statut `en_preparation`) et ses tâches, met en file `preparer_archive(archive_id)` sur la file RQ `eterna`, écrit au journal.
4. `worker/taches.py` : `preparer_archive(archive_id)` enchaîne les étapes selon les options et met à jour `TachePreparation` (étape, progression %, message en français) : copie de sécurité vérifiée (SHA-256 recalculé), extraction audio ffmpeg 16 kHz mono (couche dérivée), puis transcription (P-02), découpage (P-03), sous-titres (P-04), prix (P-05), indexation (P-06). À la fin : statut `a_verifier`. Une étape en erreur garde son message et n'efface rien.
5. `GET /archives` (mes archives), `GET /archives/{id}`, `GET /archives/{id}/preparation` (étapes et progression, pour l'écran C4).
6. `worker/Dockerfile` : lire `REDIS_URL` au lieu de l'URL écrite en dur dans `CMD`.

## Fichiers

- `backend/app/services/stockage.py` : stockage, empreinte, liens signés
- `backend/app/api/archives.py` : routes de dépôt
- `backend/app/schemas/archives.py` : schémas
- `worker/taches.py` : enchaînement des étapes
- `worker/Dockerfile` : REDIS_URL
- `backend/tests/test_depot.py` : tests
- `worker/tests/test_taches.py` : tests

## Règles éthiques concernées

- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.
- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] L'empreinte enregistrée est le SHA-256 du fichier envoyé
- [ ] Un fichier qui n'est ni vidéo ni audio → 422
- [ ] Un créateur ne peut pas déposer (403)
- [ ] Les options cochées sont enregistrées et seules ces étapes tournent
- [ ] Aucune écriture sur une clé existante du bucket `originaux`
- [ ] `GET /archives/{id}/preparation` renvoie chaque étape et sa progression

## Tests et vérifications

- `test_depot.py` : empreinte, refus de type, refus de rôle, options enregistrées, tâche mise en file (file simulée)
- `test_taches.py` : seules les étapes demandées tournent ; une étape en erreur n'efface pas les précédentes

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-01`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-01 d'Eterna : « Dépôt : original intact, empreinte, options choisies par l'archiveur » (issue #45).

1. Lis CLAUDE.md, puis docs/tickets/P-01-depot-archive.md en entier.
2. Vérifie que ces tickets sont fermés : S-01, S-02. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-01-depot-archive
   python3 scripts/kanban.py statut P-01 "En cours"
4. Fais exactement ceci :
   1) `backend/app/services/stockage.py` : client S3 (boto3 vers MinIO) ; bucket `originaux` avec versioning et object lock si disponible (sinon politique sans suppression) ; bucket `derives`. `deposer_original(flux)` écrit en streaming et calcule le SHA-256 au passage ; le nom du fichier est un UUID généré côté serveur. `lien_signe(cle, duree)` utilise `LIEN_SIGNE_DUREE_SECONDES`.
   2) Vérifications avant toute tâche : extension et type MIME autorisés (mp4, mov, mkv, avi, webm, mp3, wav, m4a), taille ≤ `TAILLE_MAX_ENVOI_MO` (4 Go dans la maquette), `ffprobe` (durée lisible, au moins une piste audio). Sinon 422 avec un message en français.
   3) `POST /archives` (multipart, archiveur seulement) : fichier, titre, année, lieu, langues parlées, description ; options de l'IA (`sequences`, `sous_titres` et leurs langues, `titres`, `prix`, `restauration` décochée par défaut) ; `droits_detenus`, `accord_personnes`, formulaires d'accord (fichiers) ; conditions de dépôt acceptées (obligatoire). Crée l'archive (statut `en_preparation`) et ses tâches, met en file `preparer_archive(archive_id)` sur la file RQ `eterna`, écrit au journal.
   4) `worker/taches.py` : `preparer_archive(archive_id)` enchaîne les étapes selon les options et met à jour `TachePreparation` (étape, progression %, message en français) : copie de sécurité vérifiée (SHA-256 recalculé), extraction audio ffmpeg 16 kHz mono (couche dérivée), puis transcription (P-02), découpage (P-03), sous-titres (P-04), prix (P-05), indexation (P-06). À la fin : statut `a_verifier`. Une étape en erreur garde son message et n'efface rien.
   5) `GET /archives` (mes archives), `GET /archives/{id}`, `GET /archives/{id}/preparation` (étapes et progression, pour l'écran C4).
   6) `worker/Dockerfile` : lire `REDIS_URL` au lieu de l'URL écrite en dur dans `CMD`.
5. Contraintes : règles éthiques 2, 5, 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-01): <résumé> (#45) »
   - git push -u origin feat/P-01-depot-archive
   - gh pr create --base main --title "feat(P-01): Dépôt : original intact, empreinte, options choisies par l'archiveur" avec le modèle de PR rempli et « Fixes #45 »
   - python3 scripts/kanban.py statut P-01 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-01-depot-archive`
2. `gh pr create --base main --title "feat(P-01): Dépôt : original intact, empreinte, options choisies par l'archiveur"`, avec « Fixes #45 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
