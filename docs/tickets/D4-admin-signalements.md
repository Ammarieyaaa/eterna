---
id: D4
ordre: 55
titre: Admin · Signalements et demandes de retrait
type: feat
domaine: Admin
labels: prototype, front, admin, éthique
priorite: P1
branche: feat/D4-admin-signalements
depend_de: P-13, S-03
taille: M
maquette: docs/maquettes/D4.jpg
figma: 57:3690
issue: 90
---

# [D4] Admin · Signalements et demandes de retrait

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Admin | M (½ à 1 jour) | `feat/D4-admin-signalements` |

**Dépend de** : P-13 (API de l'espace admin (équipe Eterna)), S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : —

**Maquette** : `docs/maquettes/D4.jpg` · [Figma, node 57:3690](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=57-3690) · **Adresse** : `/admin/signalements`

## Pourquoi

Décider après une demande de retrait : retirer définitivement ou rétablir si un accord signé existe.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/admin/signalements/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Une demande de retrait bloque la séquence tout de suite. L'équipe décide ensuite, et chaque décision est inscrite au journal. »
   - Onglets À traiter, Retraits, Sous-titres, Usages, Traités
   - Liste : signalement, reçu, statut (Urgent pour les retraits)
   - Examen d'un retrait : la séquence (« bloquée automatiquement à la réception »), la personne, son message, l'identité vérifiée, l'accord de l'archiveur ; « Retirer définitivement » et « Rétablir la séquence »
3. Brancher l'API :
   - `GET /api/admin/signalements`
   - `POST /api/admin/signalements/{id}/decision`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Retirer : confirmation (les licences en cours sont suspendues et remboursées)
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/admin/signalements/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/admin/signalements/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/D4.jpg` (textes, ordre, couleurs, polices)
- [ ] Le blocage automatique est rappelé
- [ ] Les décisions apparaissent dans le journal
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Confirmation avant retrait définitif

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/admin/signalements
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket D4`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket D4 d'Eterna : « Admin · Signalements et demandes de retrait » (issue #90).

1. Lis CLAUDE.md, puis docs/tickets/D4-admin-signalements.md en entier.
2. Regarde la maquette docs/maquettes/D4.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 57:3690), une seule fois.
3. Vérifie que ces tickets sont fermés : P-13, S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/D4-admin-signalements
   python3 scripts/kanban.py statut D4 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/admin/signalements/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Une demande de retrait bloque la séquence tout de suite. L'équipe décide ensuite, et chaque décision est inscrite au journal. »
      - Onglets À traiter, Retraits, Sous-titres, Usages, Traités
      - Liste : signalement, reçu, statut (Urgent pour les retraits)
      - Examen d'un retrait : la séquence (« bloquée automatiquement à la réception »), la personne, son message, l'identité vérifiée, l'accord de l'archiveur ; « Retirer définitivement » et « Rétablir la séquence »
   3) Brancher l'API :
      - `GET /api/admin/signalements`
      - `POST /api/admin/signalements/{id}/decision`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Retirer : confirmation (les licences en cours sont suspendues et remboursées)
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 10, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/admin/signalements
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(D4): <résumé> (#90) »
   - git push -u origin feat/D4-admin-signalements
   - gh pr create --base main --title "feat(D4): Admin · Signalements et demandes de retrait" avec le modèle de PR rempli et « Fixes #90 »
   - python3 scripts/kanban.py statut D4 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/D4-admin-signalements`
2. `gh pr create --base main --title "feat(D4): Admin · Signalements et demandes de retrait"`, avec « Fixes #90 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
