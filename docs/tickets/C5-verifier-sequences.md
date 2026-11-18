---
id: C5
ordre: 48
titre: Vérifier les séquences
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/C5-verifier-sequences
depend_de: C4, P-07
taille: M
maquette: docs/maquettes/C5.jpg
figma: 49:2150
issue: 83
---

# [C5] Vérifier les séquences

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/C5-verifier-sequences` |

**Dépend de** : C4 (Préparation par l'IA), P-07 (Pipeline · Vérification et signature de l'archiveur)  
**Débloque** : C6

**Maquette** : `docs/maquettes/C5.jpg` · [Figma, node 49:2150](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=49-2150) · **Adresse** : `/archiveur/archives/{id}/verifier/sequences`

## Pourquoi

L'archiveur contrôle les coupures faites par l'IA et peut les changer.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/sequences/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C5.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
   - Lecteur, frise des séquences
   - Tableau : début et fin, durée, « pourquoi l'IA a coupé ici »
   - Actions : fusionner, recouper, supprimer
3. Brancher l'API :
   - `GET /api/archives/{id}/sequences`
   - `POST /api/archives/{id}/sequences/fusion`, `/decoupe`, `DELETE /api/sequences/{id}`
   - `GET /api/archives/{id}/verification`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - « Valider et continuer » → étape suivante demandée au dépôt
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/verifier/sequences/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/verifier/sequences/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C5.jpg` (textes, ordre, couleurs, polices)
- [ ] La raison de chaque coupure est visible
- [ ] Le fil d'étapes saute les étapes non demandées
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Fusion de deux séquences

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/sequences
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C5`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C5 d'Eterna : « Vérifier les séquences » (issue #83).

1. Lis CLAUDE.md, puis docs/tickets/C5-verifier-sequences.md en entier.
2. Regarde la maquette docs/maquettes/C5.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 49:2150), une seule fois.
3. Vérifie que ces tickets sont fermés : C4, P-07. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C5-verifier-sequences
   python3 scripts/kanban.py statut C5 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/sequences/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C5.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
      - Lecteur, frise des séquences
      - Tableau : début et fin, durée, « pourquoi l'IA a coupé ici »
      - Actions : fusionner, recouper, supprimer
   3) Brancher l'API :
      - `GET /api/archives/{id}/sequences`
      - `POST /api/archives/{id}/sequences/fusion`, `/decoupe`, `DELETE /api/sequences/{id}`
      - `GET /api/archives/{id}/verification`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - « Valider et continuer » → étape suivante demandée au dépôt
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/sequences
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C5): <résumé> (#83) »
   - git push -u origin feat/C5-verifier-sequences
   - gh pr create --base main --title "feat(C5): Vérifier les séquences" avec le modèle de PR rempli et « Fixes #83 »
   - python3 scripts/kanban.py statut C5 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C5-verifier-sequences`
2. `gh pr create --base main --title "feat(C5): Vérifier les séquences"`, avec « Fixes #83 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
