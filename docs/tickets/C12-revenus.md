---
id: C12
ordre: 53
titre: Revenus
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/C12-revenus
depend_de: S-03, P-09
taille: S
maquette: docs/maquettes/C12.jpg
figma: 51:2945
issue: 88
---

# [C12] Revenus

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | S (2 à 4 h) | `feat/C12-revenus` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-09 (Pipeline · Licences, paiement simulé et partage 70/30)  
**Débloque** : —

**Maquette** : `docs/maquettes/C12.jpg` · [Figma, node 51:2945](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=51-2945) · **Adresse** : `/archiveur/revenus`

## Pourquoi

Voir ce que rapporte chaque licence, avec la commission d'Eterna en toute transparence.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/revenus/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C12.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Ce mois-ci, licences vendues, prochain virement
   - Tableau : date, séquence, usage, prix, votre part (70 %), part Eterna (30 %)
3. Brancher l'API :
   - `GET /api/archiveur/revenus` (route à ajouter dans ce ticket)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Export CSV
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/revenus/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/revenus/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C12.jpg` (textes, ordre, couleurs, polices)
- [ ] La part Eterna est visible sur chaque ligne
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Totaux = somme des lignes

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/revenus
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C12`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C12 d'Eterna : « Revenus » (issue #88).

1. Lis CLAUDE.md, puis docs/tickets/C12-revenus.md en entier.
2. Regarde la maquette docs/maquettes/C12.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 51:2945), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-09. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C12-revenus
   python3 scripts/kanban.py statut C12 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/revenus/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C12.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Ce mois-ci, licences vendues, prochain virement
      - Tableau : date, séquence, usage, prix, votre part (70 %), part Eterna (30 %)
   3) Brancher l'API :
      - `GET /api/archiveur/revenus` (route à ajouter dans ce ticket)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Export CSV
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/revenus
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C12): <résumé> (#88) »
   - git push -u origin feat/C12-revenus
   - gh pr create --base main --title "feat(C12): Revenus" avec le modèle de PR rempli et « Fixes #88 »
   - python3 scripts/kanban.py statut C12 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C12-revenus`
2. `gh pr create --base main --title "feat(C12): Revenus"`, avec « Fixes #88 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
