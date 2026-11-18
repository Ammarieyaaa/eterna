---
id: C4
ordre: 16
titre: Préparation par l'IA
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/C4-preparation
depend_de: C3
taille: S
maquette: docs/maquettes/C4.jpg
figma: 49:2016
issue: 51
---

# [C4] Préparation par l'IA

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | S (2 à 4 h) | `feat/C4-preparation` |

**Dépend de** : C3 (Déposer une archive)  
**Débloque** : C7, C5, C8, C9

**Maquette** : `docs/maquettes/C4.jpg` · [Figma, node 49:2016](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=49-2016) · **Adresse** : `/archiveur/archives/{id}/preparation`

## Pourquoi

Voir ce que fait l'IA, étape par étape, sans boîte noire.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/preparation/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Mes archives » › titre, badge « En préparation »
   - « Vous pouvez quitter cette page. Nous vous prévenons par e-mail quand tout est prêt à vérifier. »
   - Une ligne par tâche demandée : Copie de sécurité de l'original, Découpage en séquences, Sous-titres, Titres et descriptions, Proposition de prix ; avec statut (Terminé, %, En attente) et une phrase d'explication
   - « Commencer la vérification », désactivé avec « Disponible quand toutes les étapes sont terminées. »
3. Brancher l'API :
   - `GET /api/archives/{id}/preparation` toutes les 3 s (arrêt quand tout est terminé)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - « Commencer la vérification » → première étape de vérification
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/preparation/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/preparation/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C4.jpg` (textes, ordre, couleurs, polices)
- [ ] Seules les tâches choisies au dépôt sont affichées
- [ ] Une erreur d'étape s'affiche avec son message
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Arrêt du rafraîchissement à la fin

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/preparation
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C4`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C4 d'Eterna : « Préparation par l'IA » (issue #51).

1. Lis CLAUDE.md, puis docs/tickets/C4-preparation.md en entier.
2. Regarde la maquette docs/maquettes/C4.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 49:2016), une seule fois.
3. Vérifie que ces tickets sont fermés : C3. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C4-preparation
   python3 scripts/kanban.py statut C4 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/preparation/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Mes archives » › titre, badge « En préparation »
      - « Vous pouvez quitter cette page. Nous vous prévenons par e-mail quand tout est prêt à vérifier. »
      - Une ligne par tâche demandée : Copie de sécurité de l'original, Découpage en séquences, Sous-titres, Titres et descriptions, Proposition de prix ; avec statut (Terminé, %, En attente) et une phrase d'explication
      - « Commencer la vérification », désactivé avec « Disponible quand toutes les étapes sont terminées. »
   3) Brancher l'API :
      - `GET /api/archives/{id}/preparation` toutes les 3 s (arrêt quand tout est terminé)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - « Commencer la vérification » → première étape de vérification
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/preparation
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C4): <résumé> (#51) »
   - git push -u origin feat/C4-preparation
   - gh pr create --base main --title "feat(C4): Préparation par l'IA" avec le modèle de PR rempli et « Fixes #51 »
   - python3 scripts/kanban.py statut C4 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C4-preparation`
2. `gh pr create --base main --title "feat(C4): Préparation par l'IA"`, avec « Fixes #51 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
