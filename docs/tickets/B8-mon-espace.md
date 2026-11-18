---
id: B8
ordre: 43
titre: Mon espace
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/B8-mon-espace
depend_de: S-03, P-09
taille: M
maquette: docs/maquettes/B8.jpg
figma: 49:1453
issue: 78
---

# [B8] Mon espace

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/B8-mon-espace` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-09 (Pipeline · Licences, paiement simulé et partage 70/30)  
**Débloque** : —

**Maquette** : `docs/maquettes/B8.jpg` · [Figma, node 49:1453](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=49-1453) · **Adresse** : `/mon-espace`

## Pourquoi

Retrouver ses licences, ses demandes éducation, ses factures et ses favoris.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/mon-espace/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B8.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Mon espace », « <nom>, <profession> », lien « Paramètres du compte » (les réglages du compte ne sont pas ici)
   - Mes licences : séquence, archiveur, usage, valable jusqu'au, Télécharger
   - Mes demandes de licence éducation : envoyée le, statut (En attente, Acceptée, Refusée avec la raison), Voir ma demande, Envoyer un autre justificatif
   - Mes factures : numéro, séquence, date, montant, PDF
   - Mes favoris (composant `Resultat`)
3. Brancher l'API :
   - `GET /api/licences`
   - `GET /api/licences/education`
   - `GET /api/factures`
   - `GET /api/favoris`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - « Mes licences » et « Mes demandes » du menu du compte ouvrent la bonne section (`#licences`, `#demandes`)
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/mon-espace/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/mon-espace/page.test.tsx` : tests

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B8.jpg` (textes, ordre, couleurs, polices)
- [ ] Chaque section a son état vide
- [ ] Une demande refusée montre sa raison
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Ancre `#demandes` ouvre la section

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/mon-espace
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B8`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B8 d'Eterna : « Mon espace » (issue #78).

1. Lis CLAUDE.md, puis docs/tickets/B8-mon-espace.md en entier.
2. Regarde la maquette docs/maquettes/B8.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 49:1453), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-09. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B8-mon-espace
   python3 scripts/kanban.py statut B8 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/mon-espace/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B8.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Mon espace », « <nom>, <profession> », lien « Paramètres du compte » (les réglages du compte ne sont pas ici)
      - Mes licences : séquence, archiveur, usage, valable jusqu'au, Télécharger
      - Mes demandes de licence éducation : envoyée le, statut (En attente, Acceptée, Refusée avec la raison), Voir ma demande, Envoyer un autre justificatif
      - Mes factures : numéro, séquence, date, montant, PDF
      - Mes favoris (composant `Resultat`)
   3) Brancher l'API :
      - `GET /api/licences`
      - `GET /api/licences/education`
      - `GET /api/factures`
      - `GET /api/favoris`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - « Mes licences » et « Mes demandes » du menu du compte ouvrent la bonne section (`#licences`, `#demandes`)
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/mon-espace
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B8): <résumé> (#78) »
   - git push -u origin feat/B8-mon-espace
   - gh pr create --base main --title "feat(B8): Mon espace" avec le modèle de PR rempli et « Fixes #78 »
   - python3 scripts/kanban.py statut B8 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B8-mon-espace`
2. `gh pr create --base main --title "feat(B8): Mon espace"`, avec « Fixes #78 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
