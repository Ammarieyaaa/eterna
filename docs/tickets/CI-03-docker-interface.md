---
id: CI-03
ordre: 8
titre: Dockerfile de l'interface et service web dans docker compose
type: ci
domaine: CI/CD
labels: ci-cd, front
priorite: P0
branche: ci/CI-03-docker-interface
depend_de: CI-01
taille: S
maquette: 
figma: 
issue: 43
---

# [CI-03] Dockerfile de l'interface et service web dans docker compose

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | S (2 à 4 h) | `ci/CI-03-docker-interface` |

**Dépend de** : CI-01 (Rendre la CI stricte : versions figées, lint, format et types)  
**Débloque** : CD-02

## Pourquoi

Aujourd'hui l'interface se lance à part avec npm. Pour que `docker compose up` lance tout (exigence de la demi-finale) et que la VM serve l'interface, il faut une image Next.js.

## Ce qu'il faut faire

1. `frontend/next.config.ts` : `output: "standalone"` et une réécriture `/api/:path*` → `${process.env.API_URL_INTERNE ?? "http://localhost:8000"}/:path*` (même origine en développement, donc le cookie de session fonctionne).
2. `frontend/Dockerfile` en plusieurs étapes : `node:20-alpine` ; dépendances (`npm ci`) ; build (`NEXT_TELEMETRY_DISABLED=1 npm run build`) ; image finale avec seulement `.next/standalone`, `.next/static` et `public`, utilisateur non root, `EXPOSE 3000`, `HOSTNAME=0.0.0.0`, `CMD ["node", "server.js"]`.
3. `frontend/.dockerignore` : `node_modules`, `.next`, `.env*`.
4. `docker-compose.yml` : service `web` (build `./frontend`, `API_URL_INTERNE=http://api:8000`, port `127.0.0.1:3000:3000`, `depends_on: [api]`).
5. `docker-compose.prod.yml` : `web: restart: unless-stopped` et ajouter `web` dans le `depends_on` de caddy.
6. README, section Démarrage : `docker compose up --build` lance aussi l'interface sur http://localhost:3000.

## Fichiers

- `frontend/Dockerfile` : image de l'interface
- `frontend/.dockerignore` : fichiers exclus
- `frontend/next.config.ts` : standalone et réécriture /api
- `docker-compose.yml` : service web
- `docker-compose.prod.yml` : service web en production
- `README.md` : démarrage

## Critères d'acceptation

- [ ] `docker compose up --build` lance l'interface sur http://localhost:3000
- [ ] L'image finale fait moins de 250 Mo et tourne sans root
- [ ] Le job « Images Docker » de la CI construit l'image web
- [ ] `/api/health` répond à travers l'interface en développement

## Tests et vérifications

```bash
docker compose build web && docker image ls | grep web
docker compose up -d && curl -fsS http://localhost:3000 >/dev/null && echo ok
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CI-03`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CI-03 d'Eterna : « Dockerfile de l'interface et service web dans docker compose » (issue #43).

1. Lis CLAUDE.md, puis docs/tickets/CI-03-docker-interface.md en entier.
2. Vérifie que ces tickets sont fermés : CI-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CI-03-docker-interface
   python3 scripts/kanban.py statut CI-03 "En cours"
4. Fais exactement ceci :
   1) `frontend/next.config.ts` : `output: "standalone"` et une réécriture `/api/:path*` → `${process.env.API_URL_INTERNE ?? "http://localhost:8000"}/:path*` (même origine en développement, donc le cookie de session fonctionne).
   2) `frontend/Dockerfile` en plusieurs étapes : `node:20-alpine` ; dépendances (`npm ci`) ; build (`NEXT_TELEMETRY_DISABLED=1 npm run build`) ; image finale avec seulement `.next/standalone`, `.next/static` et `public`, utilisateur non root, `EXPOSE 3000`, `HOSTNAME=0.0.0.0`, `CMD ["node", "server.js"]`.
   3) `frontend/.dockerignore` : `node_modules`, `.next`, `.env*`.
   4) `docker-compose.yml` : service `web` (build `./frontend`, `API_URL_INTERNE=http://api:8000`, port `127.0.0.1:3000:3000`, `depends_on: [api]`).
   5) `docker-compose.prod.yml` : `web: restart: unless-stopped` et ajouter `web` dans le `depends_on` de caddy.
   6) README, section Démarrage : `docker compose up --build` lance aussi l'interface sur http://localhost:3000.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   docker compose build web && docker image ls | grep web
   docker compose up -d && curl -fsS http://localhost:3000 >/dev/null && echo ok
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CI-03): <résumé> (#43) »
   - git push -u origin ci/CI-03-docker-interface
   - gh pr create --base main --title "ci(CI-03): Dockerfile de l'interface et service web dans docker compose" avec le modèle de PR rempli et « Fixes #43 »
   - python3 scripts/kanban.py statut CI-03 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CI-03-docker-interface`
2. `gh pr create --base main --title "ci(CI-03): Dockerfile de l'interface et service web dans docker compose"`, avec « Fixes #43 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
