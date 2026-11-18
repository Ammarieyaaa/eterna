---
id: D5
ordre: 61
titre: Admin · Finances
type: feat
domaine: Admin
labels: prototype, front, admin
priorite: Perspective
branche: feat/D5-admin-finances
depend_de: P-13
taille: M
maquette: docs/maquettes/D5.jpg
figma: 59:3578
issue: 96
---

# [D5] Admin · Finances

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Admin | M (½ à 1 jour) | `feat/D5-admin-finances` |

**Dépend de** : P-13 (API de l'espace admin (équipe Eterna))  
**Débloque** : —

**Maquette** : `docs/maquettes/D5.jpg` · [Figma, node 59:3578](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=59-3578) · **Adresse** : `/admin/finances`

## Pourquoi

Suivre l'argent : ce qui revient aux archiveurs, ce que garde Eterna, les virements et les remboursements.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/admin/finances/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D5.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Licences payantes, part des archiveurs (70 %), part Eterna (30 %)
   - Virements du 1er du mois
   - Remboursements sous 14 jours
   - « Exporter le relevé »
3. Brancher l'API :
   - `GET /api/admin/finances`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Export CSV
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/admin/finances/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/admin/finances/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/D5.jpg` (textes, ordre, couleurs, polices)
- [ ] 70 % + 30 % = 100 % sur chaque ligne
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Totaux

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/admin/finances
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket D5`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket D5 d'Eterna : « Admin · Finances » (issue #96).

1. Lis CLAUDE.md, puis docs/tickets/D5-admin-finances.md en entier.
2. Regarde la maquette docs/maquettes/D5.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 59:3578), une seule fois.
3. Vérifie que ces tickets sont fermés : P-13. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/D5-admin-finances
   python3 scripts/kanban.py statut D5 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/admin/finances/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D5.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Licences payantes, part des archiveurs (70 %), part Eterna (30 %)
      - Virements du 1er du mois
      - Remboursements sous 14 jours
      - « Exporter le relevé »
   3) Brancher l'API :
      - `GET /api/admin/finances`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Export CSV
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/admin/finances
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(D5): <résumé> (#96) »
   - git push -u origin feat/D5-admin-finances
   - gh pr create --base main --title "feat(D5): Admin · Finances" avec le modèle de PR rempli et « Fixes #96 »
   - python3 scripts/kanban.py statut D5 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/D5-admin-finances`
2. `gh pr create --base main --title "feat(D5): Admin · Finances"`, avec « Fixes #96 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
