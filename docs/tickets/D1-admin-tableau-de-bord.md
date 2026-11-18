---
id: D1
ordre: 59
titre: Admin · Tableau de bord
type: feat
domaine: Admin
labels: prototype, front, admin, éthique
priorite: Perspective
branche: feat/D1-admin-tableau-de-bord
depend_de: P-13
taille: M
maquette: docs/maquettes/D1.jpg
figma: 57:3024
issue: 94
---

# [D1] Admin · Tableau de bord

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Admin | M (½ à 1 jour) | `feat/D1-admin-tableau-de-bord` |

**Dépend de** : P-13 (API de l'espace admin (équipe Eterna))  
**Débloque** : —

**Maquette** : `docs/maquettes/D1.jpg` · [Figma, node 57:3024](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=57-3024) · **Adresse** : `/admin`

## Pourquoi

L'équipe voit ce qui attend une décision.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/admin/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Chiffres du mois : licences, part Eterna, archiveurs actifs, séquences publiées
   - À traiter : signalements et demandes de retrait (Urgent), demandes éducation, nouveaux archiveurs, virements du 1er
   - Dernières activités (lien vers le journal)
3. Brancher l'API :
   - `GET /api/admin/resume`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Chaque ligne « À traiter » mène à son écran
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/admin/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/admin/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/D1.jpg` (textes, ordre, couleurs, polices)
- [ ] Les retraits apparaissent en premier
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Ordre des éléments à traiter

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/admin
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket D1`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket D1 d'Eterna : « Admin · Tableau de bord » (issue #94).

1. Lis CLAUDE.md, puis docs/tickets/D1-admin-tableau-de-bord.md en entier.
2. Regarde la maquette docs/maquettes/D1.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 57:3024), une seule fois.
3. Vérifie que ces tickets sont fermés : P-13. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/D1-admin-tableau-de-bord
   python3 scripts/kanban.py statut D1 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/admin/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Chiffres du mois : licences, part Eterna, archiveurs actifs, séquences publiées
      - À traiter : signalements et demandes de retrait (Urgent), demandes éducation, nouveaux archiveurs, virements du 1er
      - Dernières activités (lien vers le journal)
   3) Brancher l'API :
      - `GET /api/admin/resume`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Chaque ligne « À traiter » mène à son écran
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 10, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/admin
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(D1): <résumé> (#94) »
   - git push -u origin feat/D1-admin-tableau-de-bord
   - gh pr create --base main --title "feat(D1): Admin · Tableau de bord" avec le modèle de PR rempli et « Fixes #94 »
   - python3 scripts/kanban.py statut D1 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/D1-admin-tableau-de-bord`
2. `gh pr create --base main --title "feat(D1): Admin · Tableau de bord"`, avec « Fixes #94 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
