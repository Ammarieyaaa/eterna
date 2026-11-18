---
id: D6
ordre: 62
titre: Admin · Journal
type: feat
domaine: Admin
labels: prototype, front, admin, éthique
priorite: Perspective
branche: feat/D6-admin-journal
depend_de: P-13, S-01
taille: S
maquette: docs/maquettes/D6.jpg
figma: 59:3749
issue: 97
---

# [D6] Admin · Journal

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Admin | S (2 à 4 h) | `feat/D6-admin-journal` |

**Dépend de** : P-13 (API de l'espace admin (équipe Eterna)), S-01 (Modèle de données, migrations et journal immuable)  
**Débloque** : —

**Maquette** : `docs/maquettes/D6.jpg` · [Figma, node 59:3749](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=59-3749) · **Adresse** : `/admin/journal`

## Pourquoi

Prouver ce qui s'est passé : chaque signature, licence, décision et connexion de l'équipe, impossible à modifier.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/admin/journal/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D6.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Chaque … est inscrit ici. Le journal ne peut pas être modifié. »
   - Date et heure, acteur, action, objet
   - Filtres, « Exporter »
   - État de la chaîne d'empreintes (intègre ou ligne incohérente)
3. Brancher l'API :
   - `GET /api/admin/journal`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Aucun bouton de modification ou de suppression
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/admin/journal/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/admin/journal/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/D6.jpg` (textes, ordre, couleurs, polices)
- [ ] Aucune action d'édition dans l'interface
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Affichage de l'état de la chaîne

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/admin/journal
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket D6`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket D6 d'Eterna : « Admin · Journal » (issue #97).

1. Lis CLAUDE.md, puis docs/tickets/D6-admin-journal.md en entier.
2. Regarde la maquette docs/maquettes/D6.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 59:3749), une seule fois.
3. Vérifie que ces tickets sont fermés : P-13, S-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/D6-admin-journal
   python3 scripts/kanban.py statut D6 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/admin/journal/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D6.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Chaque … est inscrit ici. Le journal ne peut pas être modifié. »
      - Date et heure, acteur, action, objet
      - Filtres, « Exporter »
      - État de la chaîne d'empreintes (intègre ou ligne incohérente)
   3) Brancher l'API :
      - `GET /api/admin/journal`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Aucun bouton de modification ou de suppression
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/admin/journal
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(D6): <résumé> (#97) »
   - git push -u origin feat/D6-admin-journal
   - gh pr create --base main --title "feat(D6): Admin · Journal" avec le modèle de PR rempli et « Fixes #97 »
   - python3 scripts/kanban.py statut D6 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/D6-admin-journal`
2. `gh pr create --base main --title "feat(D6): Admin · Journal"`, avec « Fixes #97 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
