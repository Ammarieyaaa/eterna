---
id: C2
ordre: 47
titre: Mes archives
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/C2-mes-archives
depend_de: S-03, P-01
taille: S
maquette: docs/maquettes/C2.jpg
figma: 49:1635
issue: 82
---

# [C2] Mes archives

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | S (2 à 4 h) | `feat/C2-mes-archives` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-01 (Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur)  
**Débloque** : —

**Maquette** : `docs/maquettes/C2.jpg` · [Figma, node 49:1635](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=49-1635) · **Adresse** : `/archiveur/archives`

## Pourquoi

Retrouver toutes ses archives et leur état.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Liste : titre, date de dépôt, durée, statut (À vérifier, En préparation, Publiée, Bloquée avec « accord manquant »), licences vendues, revenus
   - Recherche dans mes archives (la barre de l'en-tête arrive ici)
3. Brancher l'API :
   - `GET /api/archives?q=`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Clic → préparation (C4), vérification (C5…) ou archive publiée (C11) selon le statut
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C2.jpg` (textes, ordre, couleurs, polices)
- [ ] Le motif d'un blocage est visible
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Lien selon le statut

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C2`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C2 d'Eterna : « Mes archives » (issue #82).

1. Lis CLAUDE.md, puis docs/tickets/C2-mes-archives.md en entier.
2. Regarde la maquette docs/maquettes/C2.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 49:1635), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C2-mes-archives
   python3 scripts/kanban.py statut C2 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Liste : titre, date de dépôt, durée, statut (À vérifier, En préparation, Publiée, Bloquée avec « accord manquant »), licences vendues, revenus
      - Recherche dans mes archives (la barre de l'en-tête arrive ici)
   3) Brancher l'API :
      - `GET /api/archives?q=`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Clic → préparation (C4), vérification (C5…) ou archive publiée (C11) selon le statut
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 1 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C2): <résumé> (#82) »
   - git push -u origin feat/C2-mes-archives
   - gh pr create --base main --title "feat(C2): Mes archives" avec le modèle de PR rempli et « Fixes #82 »
   - python3 scripts/kanban.py statut C2 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C2-mes-archives`
2. `gh pr create --base main --title "feat(C2): Mes archives"`, avec « Fixes #82 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
