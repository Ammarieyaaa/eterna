---
id: CI-01
ordre: 2
titre: Rendre la CI stricte : versions figées, lint, format et types
type: ci
domaine: CI/CD
labels: ci-cd
priorite: P0
branche: ci/CI-01-ci-stricte
depend_de: CI-00
taille: M
maquette: 
figma: 
issue: 37
---

# [CI-01] Rendre la CI stricte : versions figées, lint, format et types

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | M (½ à 1 jour) | `ci/CI-01-ci-stricte` |

**Dépend de** : CI-00 (Installer les outils du projet : CI/CD, tickets, maquettes, kanban)  
**Débloque** : CI-02, S-01, S-03, CI-03

## Pourquoi

Le jury note l'avancement technique (35 %). Une CI qui vérifie le style, les types et les tests à chaque PR évite de casser la démo à la dernière minute. Aujourd'hui les dépendances ne sont pas figées et l'interface n'a ni lockfile ni lint.

## Ce qu'il faut faire

1. API : créer `backend/pyproject.toml` avec ruff (line-length 100, target py312, règles E, F, W, I, B, UP) et pytest (`testpaths = ["tests"]`, `pythonpath = ["."]`, marqueurs `lent` et `demo`).
2. API : séparer `backend/requirements.txt` (exécution, versions exactes `==`) et `backend/requirements-dev.txt` (`-r requirements.txt`, pytest, pytest-cov, httpx, ruff). Retirer pytest et httpx du fichier d'exécution. Figer les versions depuis un venv propre (`pip freeze`), seulement pour les paquets listés.
3. API : `ruff format .` puis `ruff check --fix .` sur le code existant.
4. Worker : figer `worker/requirements.txt` ; installer torch en version CPU (première ligne `--extra-index-url https://download.pytorch.org/whl/cpu`, puis `torch==<version>+cpu`). Cela évite environ 2 Go de CUDA dans l'image et dans la CI.
5. Worker : `worker/pyproject.toml` (ruff, pytest avec `pythonpath = [".", "../backend"]` et le marqueur `lent`) et `worker/requirements-dev.txt`.
6. Interface : `npm install` pour générer `frontend/package-lock.json` (à committer) ; ajouter `tsconfig.json` strict, `next.config.ts`, ESLint en configuration plate (`eslint.config.mjs`, eslint-config-next).
7. Interface : scripts `"lint": "eslint ."` et `"typecheck": "tsc --noEmit"` dans `package.json`.
8. CI : dans `.github/workflows/ci.yml`, job Interface, remplacer l'étape `actions/cache` par `cache: npm` et `cache-dependency-path: frontend/package-lock.json` dans `actions/setup-node`.
9. Vérifier que tous les jobs de la CI passent sur la PR.

## Fichiers

- `backend/pyproject.toml` : ruff et pytest
- `backend/requirements.txt` : versions figées
- `backend/requirements-dev.txt` : outils de test
- `worker/pyproject.toml` : ruff et pytest
- `worker/requirements.txt` : versions figées, torch CPU
- `worker/requirements-dev.txt` : outils de test
- `frontend/package-lock.json` : versions figées
- `frontend/tsconfig.json` : TypeScript strict
- `frontend/eslint.config.mjs` : lint
- `frontend/next.config.ts` : configuration Next
- `.github/workflows/ci.yml` : cache npm

## Critères d'acceptation

- [ ] Toutes les dépendances Python ont une version exacte
- [ ] `ruff check` et `ruff format --check` passent sur backend et worker
- [ ] `npm run lint` et `npm run typecheck` passent
- [ ] La CI utilise `npm ci` et le cache npm
- [ ] Aucun comportement de l'application n'a changé
- [ ] La CI est verte sur la PR

## Tests et vérifications

- `test_health.py` passe toujours

```bash
cd backend && pip install -r requirements-dev.txt && ruff check . && ruff format --check . && python -m pytest -q
cd frontend && npm ci && npm run lint && npm run typecheck && npm run build
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CI-01`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CI-01 d'Eterna : « Rendre la CI stricte : versions figées, lint, format et types » (issue #37).

1. Lis CLAUDE.md, puis docs/tickets/CI-01-ci-stricte.md en entier.
2. Vérifie que ces tickets sont fermés : CI-00. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CI-01-ci-stricte
   python3 scripts/kanban.py statut CI-01 "En cours"
4. Fais exactement ceci :
   1) API : créer `backend/pyproject.toml` avec ruff (line-length 100, target py312, règles E, F, W, I, B, UP) et pytest (`testpaths = ["tests"]`, `pythonpath = ["."]`, marqueurs `lent` et `demo`).
   2) API : séparer `backend/requirements.txt` (exécution, versions exactes `==`) et `backend/requirements-dev.txt` (`-r requirements.txt`, pytest, pytest-cov, httpx, ruff). Retirer pytest et httpx du fichier d'exécution. Figer les versions depuis un venv propre (`pip freeze`), seulement pour les paquets listés.
   3) API : `ruff format .` puis `ruff check --fix .` sur le code existant.
   4) Worker : figer `worker/requirements.txt` ; installer torch en version CPU (première ligne `--extra-index-url https://download.pytorch.org/whl/cpu`, puis `torch==<version>+cpu`). Cela évite environ 2 Go de CUDA dans l'image et dans la CI.
   5) Worker : `worker/pyproject.toml` (ruff, pytest avec `pythonpath = [".", "../backend"]` et le marqueur `lent`) et `worker/requirements-dev.txt`.
   6) Interface : `npm install` pour générer `frontend/package-lock.json` (à committer) ; ajouter `tsconfig.json` strict, `next.config.ts`, ESLint en configuration plate (`eslint.config.mjs`, eslint-config-next).
   7) Interface : scripts `"lint": "eslint ."` et `"typecheck": "tsc --noEmit"` dans `package.json`.
   8) CI : dans `.github/workflows/ci.yml`, job Interface, remplacer l'étape `actions/cache` par `cache: npm` et `cache-dependency-path: frontend/package-lock.json` dans `actions/setup-node`.
   9) Vérifier que tous les jobs de la CI passent sur la PR.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && pip install -r requirements-dev.txt && ruff check . && ruff format --check . && python -m pytest -q
   cd frontend && npm ci && npm run lint && npm run typecheck && npm run build
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CI-01): <résumé> (#37) »
   - git push -u origin ci/CI-01-ci-stricte
   - gh pr create --base main --title "ci(CI-01): Rendre la CI stricte : versions figées, lint, format et types" avec le modèle de PR rempli et « Fixes #37 »
   - python3 scripts/kanban.py statut CI-01 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CI-01-ci-stricte`
2. `gh pr create --base main --title "ci(CI-01): Rendre la CI stricte : versions figées, lint, format et types"`, avec « Fixes #37 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
