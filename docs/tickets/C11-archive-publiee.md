---
id: C11
ordre: 52
titre: Archive publiée
type: feat
domaine: Interface
labels: prototype, front, éthique
priorite: P1
branche: feat/C11-archive-publiee
depend_de: C10
taille: S
maquette: docs/maquettes/C11.jpg
figma: 51:2837
issue: 87
---

# [C11] Archive publiée

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | S (2 à 4 h) | `feat/C11-archive-publiee` |

**Dépend de** : C10 (Signer et publier)  
**Débloque** : —

**Maquette** : `docs/maquettes/C11.jpg` · [Figma, node 51:2837](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=51-2837) · **Adresse** : `/archiveur/archives/{id}/publiee`

## Pourquoi

Confirmer la publication et garder la preuve de la signature.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/publiee/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C11.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Nombre de séquences publiées
   - L'attestation signée : qui, quand, PDF
   - Les séquences restées bloquées et pourquoi
   - « Voir sur le site »
3. Brancher l'API :
   - `GET /api/archives/{id}/attestation`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - « Voir sur le site » → B2 filtré sur cette archive
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/publiee/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/publiee/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 9.** Rien n'est publié sans la signature de l'archiveur (case, nom, code) ; la signature crée une attestation datée, inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [x] Fidèle à `docs/maquettes/C11.jpg` (textes, ordre, couleurs, polices)
- [x] L'empreinte de l'attestation est affichée
- [x] États chargement, vide et erreur prévus
- [x] Utilisable au clavier, focus visible, contrastes AA
- [x] Lisible à 1440 px et à 1024 px
- [x] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Liste des séquences bloquées

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/publiee
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C11`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C11 d'Eterna : « Archive publiée » (issue #87).

1. Lis CLAUDE.md, puis docs/tickets/C11-archive-publiee.md en entier.
2. Regarde la maquette docs/maquettes/C11.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 51:2837), une seule fois.
3. Vérifie que ces tickets sont fermés : C10. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C11-archive-publiee
   python3 scripts/kanban.py statut C11 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/publiee/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C11.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Nombre de séquences publiées
      - L'attestation signée : qui, quand, PDF
      - Les séquences restées bloquées et pourquoi
      - « Voir sur le site »
   3) Brancher l'API :
      - `GET /api/archives/{id}/attestation`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - « Voir sur le site » → B2 filtré sur cette archive
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 9, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/publiee
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C11): <résumé> (#87) »
   - git push -u origin feat/C11-archive-publiee
   - gh pr create --base main --title "feat(C11): Archive publiée" avec le modèle de PR rempli et « Fixes #87 »
   - python3 scripts/kanban.py statut C11 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C11-archive-publiee`
2. `gh pr create --base main --title "feat(C11): Archive publiée"`, avec « Fixes #87 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
