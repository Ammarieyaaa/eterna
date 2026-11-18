---
id: C1
ordre: 46
titre: Tableau de bord de l'archiveur
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/C1-tableau-de-bord
depend_de: S-03, P-01
taille: M
maquette: docs/maquettes/C1.jpg
figma: 11:522
issue: 81
---

# [C1] Tableau de bord de l'archiveur

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/C1-tableau-de-bord` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-01 (Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur)  
**Débloque** : —

**Maquette** : `docs/maquettes/C1.jpg` · [Figma, node 11:522](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=11-522) · **Adresse** : `/archiveur`

## Pourquoi

Voir d'un coup d'œil ce qui est en préparation, ce qui attend sa vérification et ce qu'on a gagné.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Date du jour, « Bonjour, <organisation> », bouton « Déposer une archive »
   - Indicateurs : heures d'archives, séquences publiées, prêtes à vérifier, revenus du mois (« 70 % de chaque licence »)
   - En préparation : archive, durée, étapes Reçue / En préparation (%) / À vérifier par vous
   - Prêtes à vérifier : timecode, titre, lieu, langue, durée, badge « Non relu », « Vérifier »
   - « Rien n'est publié sans votre validation. »
3. Brancher l'API :
   - `GET /api/archives`
   - `GET /api/archiveur/resume` (route à ajouter dans ce ticket : indicateurs du mois)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - « Vérifier » → l'étape de vérification en cours de l'archive
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.
- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C1.jpg` (textes, ordre, couleurs, polices)
- [ ] Les chiffres viennent de l'API
- [ ] La part de 70 % est rappelée
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- États vides (aucune archive)

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C1`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C1 d'Eterna : « Tableau de bord de l'archiveur » (issue #81).

1. Lis CLAUDE.md, puis docs/tickets/C1-tableau-de-bord.md en entier.
2. Regarde la maquette docs/maquettes/C1.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 11:522), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C1-tableau-de-bord
   python3 scripts/kanban.py statut C1 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Date du jour, « Bonjour, <organisation> », bouton « Déposer une archive »
      - Indicateurs : heures d'archives, séquences publiées, prêtes à vérifier, revenus du mois (« 70 % de chaque licence »)
      - En préparation : archive, durée, étapes Reçue / En préparation (%) / À vérifier par vous
      - Prêtes à vérifier : timecode, titre, lieu, langue, durée, badge « Non relu », « Vérifier »
      - « Rien n'est publié sans votre validation. »
   3) Brancher l'API :
      - `GET /api/archives`
      - `GET /api/archiveur/resume` (route à ajouter dans ce ticket : indicateurs du mois)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - « Vérifier » → l'étape de vérification en cours de l'archive
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 8, 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C1): <résumé> (#81) »
   - git push -u origin feat/C1-tableau-de-bord
   - gh pr create --base main --title "feat(C1): Tableau de bord de l'archiveur" avec le modèle de PR rempli et « Fixes #81 »
   - python3 scripts/kanban.py statut C1 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C1-tableau-de-bord`
2. `gh pr create --base main --title "feat(C1): Tableau de bord de l'archiveur"`, avec « Fixes #81 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
