---
id: D3
ordre: 60
titre: Admin · Nouveaux archiveurs
type: feat
domaine: Admin
labels: prototype, front, admin, éthique
priorite: Perspective
branche: feat/D3-admin-archiveurs
depend_de: P-13
taille: S
maquette: docs/maquettes/D3.jpg
figma: 59:3414
issue: 95
---

# [D3] Admin · Nouveaux archiveurs

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Admin | S (2 à 4 h) | `feat/D3-admin-archiveurs` |

**Dépend de** : P-13 (API de l'espace admin (équipe Eterna))  
**Débloque** : —

**Maquette** : `docs/maquettes/D3.jpg` · [Figma, node 59:3414](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=59-3414) · **Adresse** : `/admin/archiveurs`

## Pourquoi

Vérifier un compte archiveur avant sa première publication.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/admin/archiveurs/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Liste des comptes à vérifier
   - Documents et statut de l'organisation
   - « Valider » et « Refuser »
3. Brancher l'API :
   - `GET /api/admin/archiveurs`
   - `POST /api/admin/archiveurs/{id}/decision`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
5. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/admin/archiveurs/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/admin/archiveurs/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/D3.jpg` (textes, ordre, couleurs, polices)
- [ ] Décision inscrite au journal
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Affichage des documents

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/admin/archiveurs
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket D3`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket D3 d'Eterna : « Admin · Nouveaux archiveurs » (issue #95).

1. Lis CLAUDE.md, puis docs/tickets/D3-admin-archiveurs.md en entier.
2. Regarde la maquette docs/maquettes/D3.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 59:3414), une seule fois.
3. Vérifie que ces tickets sont fermés : P-13. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/D3-admin-archiveurs
   python3 scripts/kanban.py statut D3 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/admin/archiveurs/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Liste des comptes à vérifier
      - Documents et statut de l'organisation
      - « Valider » et « Refuser »
   3) Brancher l'API :
      - `GET /api/admin/archiveurs`
      - `POST /api/admin/archiveurs/{id}/decision`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   5) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/admin/archiveurs
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(D3): <résumé> (#95) »
   - git push -u origin feat/D3-admin-archiveurs
   - gh pr create --base main --title "feat(D3): Admin · Nouveaux archiveurs" avec le modèle de PR rempli et « Fixes #95 »
   - python3 scripts/kanban.py statut D3 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/D3-admin-archiveurs`
2. `gh pr create --base main --title "feat(D3): Admin · Nouveaux archiveurs"`, avec « Fixes #95 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
