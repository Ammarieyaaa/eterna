---
id: P-06
ordre: 19
titre: Pipeline · Indexation : embeddings multilingues dans pgvector
type: feat
domaine: Pipeline IA
labels: prototype, ia
priorite: P0
branche: feat/P-06-indexation
depend_de: P-03
taille: S
maquette: 
figma: 
issue: 54
---

# [P-06] Pipeline · Indexation : embeddings multilingues dans pgvector

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | S (2 à 4 h) | `feat/P-06-indexation` |

**Dépend de** : P-03 (Pipeline · Découpage en séquences et aperçus filigranés)  
**Débloque** : P-08, M-03

## Pourquoi

La recherche par le sens (« des gens qui dansent dans la rue » retrouve « on dansait dans la rue après le concert ») repose sur ces vecteurs. Une requête en français doit retrouver un passage en derja ou en wolof.

## Ce qu'il faut faire

1. `backend/app/services/embeddings.py` (partagé par l'API et le worker) : modèle `EMBEDDINGS_MODELE` (`intfloat/multilingual-e5-base`, 768 dimensions), sur CPU, chargé une fois ; `vecteur_passage(texte)` avec le préfixe `passage: ` et `vecteur_requete(texte)` avec `query: ` ; vecteurs normalisés.
2. `worker/pipelines/embeddings.py` : un vecteur par segment (texte original, plus le sous-titre français s'il existe), écrit dans `Segment.vecteur`.
3. Vérifier que l'index HNSW de S-01 est utilisé (`EXPLAIN` sur la requête de recherche).

## Fichiers

- `backend/app/services/embeddings.py` : vectorisation partagée
- `worker/pipelines/embeddings.py` : indexation des segments
- `worker/tests/test_embeddings.py` : tests avec modèle simulé

## Règles éthiques concernées

- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.

## Critères d'acceptation

- [ ] Vecteurs de 768 dimensions, normalisés
- [ ] Préfixes `passage: ` et `query: ` respectés
- [ ] Le même module sert à l'API et au worker
- [ ] L'index HNSW est utilisé

## Tests et vérifications

- `test_embeddings.py` : dimension, normalisation, préfixes

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-06`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-06 d'Eterna : « Indexation : embeddings multilingues dans pgvector » (issue #54).

1. Lis CLAUDE.md, puis docs/tickets/P-06-indexation.md en entier.
2. Vérifie que ces tickets sont fermés : P-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-06-indexation
   python3 scripts/kanban.py statut P-06 "En cours"
4. Fais exactement ceci :
   1) `backend/app/services/embeddings.py` (partagé par l'API et le worker) : modèle `EMBEDDINGS_MODELE` (`intfloat/multilingual-e5-base`, 768 dimensions), sur CPU, chargé une fois ; `vecteur_passage(texte)` avec le préfixe `passage: ` et `vecteur_requete(texte)` avec `query: ` ; vecteurs normalisés.
   2) `worker/pipelines/embeddings.py` : un vecteur par segment (texte original, plus le sous-titre français s'il existe), écrit dans `Segment.vecteur`.
   3) Vérifier que l'index HNSW de S-01 est utilisé (`EXPLAIN` sur la requête de recherche).
5. Contraintes : règles éthiques 5 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-06): <résumé> (#54) »
   - git push -u origin feat/P-06-indexation
   - gh pr create --base main --title "feat(P-06): Indexation : embeddings multilingues dans pgvector" avec le modèle de PR rempli et « Fixes #54 »
   - python3 scripts/kanban.py statut P-06 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-06-indexation`
2. `gh pr create --base main --title "feat(P-06): Indexation : embeddings multilingues dans pgvector"`, avec « Fixes #54 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
