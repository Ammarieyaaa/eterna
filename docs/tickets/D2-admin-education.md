---
id: D2
ordre: 54
titre: Admin · Demandes de licence éducation
type: feat
domaine: Admin
labels: prototype, front, admin, éthique
priorite: P1
branche: feat/D2-admin-education
depend_de: P-13, S-03
taille: M
maquette: docs/maquettes/D2.jpg
figma: 57:3339
issue: 89
---

# [D2] Admin · Demandes de licence éducation

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Admin | M (½ à 1 jour) | `feat/D2-admin-education` |

**Dépend de** : P-13 (API de l'espace admin (équipe Eterna)), S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : —

**Maquette** : `docs/maquettes/D2.jpg` · [Figma, node 57:3339](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=57-3339) · **Adresse** : `/admin/education`

## Pourquoi

Vérifier les justificatifs pour que la licence gratuite aille aux enseignants et aux chercheurs.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/admin/education/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Vérifiez le justificatif, puis acceptez ou refusez. Le demandeur reçoit la réponse par e-mail. »
   - Onglets À examiner, Acceptées, Refusées
   - Liste : demandeur, établissement, séquence, envoyée le
   - Examen : aperçu du justificatif (« Ouvrir en grand »), vérifications à cocher (le nom correspond au compte, document de moins d'un an, l'établissement enseigne ou fait de la recherche), raison du refus, « Accepter » et « Refuser »
3. Brancher l'API :
   - `GET /api/admin/education`
   - `POST /api/admin/education/{id}/decision`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Refuser exige une raison
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/admin/education/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/admin/education/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/D2.jpg` (textes, ordre, couleurs, polices)
- [ ] Le justificatif s'ouvre par un lien signé court
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Refus sans raison impossible

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/admin/education
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket D2`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket D2 d'Eterna : « Admin · Demandes de licence éducation » (issue #89).

1. Lis CLAUDE.md, puis docs/tickets/D2-admin-education.md en entier.
2. Regarde la maquette docs/maquettes/D2.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 57:3339), une seule fois.
3. Vérifie que ces tickets sont fermés : P-13, S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/D2-admin-education
   python3 scripts/kanban.py statut D2 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/admin/education/page.tsx` (mise en page : admin). Reproduire `docs/maquettes/D2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Vérifiez le justificatif, puis acceptez ou refusez. Le demandeur reçoit la réponse par e-mail. »
      - Onglets À examiner, Acceptées, Refusées
      - Liste : demandeur, établissement, séquence, envoyée le
      - Examen : aperçu du justificatif (« Ouvrir en grand »), vérifications à cocher (le nom correspond au compte, document de moins d'un an, l'établissement enseigne ou fait de la recherche), raison du refus, « Accepter » et « Refuser »
   3) Brancher l'API :
      - `GET /api/admin/education`
      - `POST /api/admin/education/{id}/decision`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Refuser exige une raison
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/admin/education
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(D2): <résumé> (#89) »
   - git push -u origin feat/D2-admin-education
   - gh pr create --base main --title "feat(D2): Admin · Demandes de licence éducation" avec le modèle de PR rempli et « Fixes #89 »
   - python3 scripts/kanban.py statut D2 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/D2-admin-education`
2. `gh pr create --base main --title "feat(D2): Admin · Demandes de licence éducation"`, avec « Fixes #89 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
