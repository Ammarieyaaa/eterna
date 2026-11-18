---
id: C13
ordre: 58
titre: Paramètres de l'archiveur
type: feat
domaine: Interface
labels: prototype, front, éthique
priorite: Perspective
branche: feat/C13-parametres
depend_de: S-02, S-03
taille: M
maquette: docs/maquettes/C13.jpg
figma: 56:2928
issue: 93
---

# [C13] Paramètres de l'archiveur

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Interface | M (½ à 1 jour) | `feat/C13-parametres` |

**Dépend de** : S-02 (Comptes, sessions et rôles (créateur, archiveur, admin)), S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : —

**Maquette** : `docs/maquettes/C13.jpg` · [Figma, node 56:2928](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=56-2928) · **Adresse** : `/archiveur/parametres`

## Pourquoi

Gérer l'organisation, le téléphone de signature, le virement et l'équipe.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/parametres/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C13.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Organisation
   - Téléphone pour le code de signature
   - Compte bancaire et fréquence des virements
   - Sécurité et membres de l'équipe
   - « Retirer toutes mes archives »
   - Se déconnecter
3. Brancher l'API :
   - `PATCH /api/comptes/moi`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - « Retirer toutes mes archives » : confirmation, blocage immédiat, licences en cours respectées
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/parametres/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/parametres/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C13.jpg` (textes, ordre, couleurs, polices)
- [ ] Confirmation en deux étapes
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Confirmation du retrait global

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/parametres
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C13`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C13 d'Eterna : « Paramètres de l'archiveur » (issue #93).

1. Lis CLAUDE.md, puis docs/tickets/C13-parametres.md en entier.
2. Regarde la maquette docs/maquettes/C13.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 56:2928), une seule fois.
3. Vérifie que ces tickets sont fermés : S-02, S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C13-parametres
   python3 scripts/kanban.py statut C13 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/parametres/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C13.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Organisation
      - Téléphone pour le code de signature
      - Compte bancaire et fréquence des virements
      - Sécurité et membres de l'équipe
      - « Retirer toutes mes archives »
      - Se déconnecter
   3) Brancher l'API :
      - `PATCH /api/comptes/moi`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - « Retirer toutes mes archives » : confirmation, blocage immédiat, licences en cours respectées
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 10 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/parametres
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C13): <résumé> (#93) »
   - git push -u origin feat/C13-parametres
   - gh pr create --base main --title "feat(C13): Paramètres de l'archiveur" avec le modèle de PR rempli et « Fixes #93 »
   - python3 scripts/kanban.py statut C13 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C13-parametres`
2. `gh pr create --base main --title "feat(C13): Paramètres de l'archiveur"`, avec « Fixes #93 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
