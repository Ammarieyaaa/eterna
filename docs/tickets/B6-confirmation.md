---
id: B6
ordre: 29
titre: Licence obtenue
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/B6-confirmation
depend_de: B4
taille: S
maquette: docs/maquettes/B6.jpg
figma: 44:1825
issue: 64
---

# [B6] Licence obtenue

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | S (2 à 4 h) | `feat/B6-confirmation` |

**Dépend de** : B4 (Choisir une licence)  
**Débloque** : CI-05, B7

**Maquette** : `docs/maquettes/B6.jpg` · [Figma, node 44:1825](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=44-1825) · **Adresse** : `/licences/{id}/confirmation`

## Pourquoi

Confirmer la licence et donner tout ce qu'il faut pour l'utiliser.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/licences/[id]/confirmation/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B6.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Licence obtenue », « Vous pouvez utiliser « <titre> » dans un documentaire jusqu'au <date>. »
   - « Télécharger la vidéo » (→ B7)
   - Attestation de licence n° ETR-… (PDF), facture n° F-… (PDF)
   - « Une copie a été envoyée à <e-mail>. » (e-mail simulé en démo)
   - « Voir mes licences », « Retour à la recherche »
3. Brancher l'API :
   - `GET /api/licences/{id}`
   - `GET /api/licences/{id}/attestation.pdf`, `/facture.pdf`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Tant que B7 n'existe pas, « Télécharger la vidéo » est désactivé avec « Bientôt disponible »
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/licences/[id]/confirmation/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/licences/[id]/confirmation/page.test.tsx` : tests

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B6.jpg` (textes, ordre, couleurs, polices)
- [ ] Les PDF s'ouvrent
- [ ] Date de fin et usage viennent de l'API
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Affichage des numéros de licence et de facture

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/licences/<id>/confirmation
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B6`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B6 d'Eterna : « Licence obtenue » (issue #64).

1. Lis CLAUDE.md, puis docs/tickets/B6-confirmation.md en entier.
2. Regarde la maquette docs/maquettes/B6.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 44:1825), une seule fois.
3. Vérifie que ces tickets sont fermés : B4. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B6-confirmation
   python3 scripts/kanban.py statut B6 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/licences/[id]/confirmation/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B6.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Licence obtenue », « Vous pouvez utiliser « <titre> » dans un documentaire jusqu'au <date>. »
      - « Télécharger la vidéo » (→ B7)
      - Attestation de licence n° ETR-… (PDF), facture n° F-… (PDF)
      - « Une copie a été envoyée à <e-mail>. » (e-mail simulé en démo)
      - « Voir mes licences », « Retour à la recherche »
   3) Brancher l'API :
      - `GET /api/licences/{id}`
      - `GET /api/licences/{id}/attestation.pdf`, `/facture.pdf`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Tant que B7 n'existe pas, « Télécharger la vidéo » est désactivé avec « Bientôt disponible »
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/licences/<id>/confirmation
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B6): <résumé> (#64) »
   - git push -u origin feat/B6-confirmation
   - gh pr create --base main --title "feat(B6): Licence obtenue" avec le modèle de PR rempli et « Fixes #64 »
   - python3 scripts/kanban.py statut B6 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B6-confirmation`
2. `gh pr create --base main --title "feat(B6): Licence obtenue"`, avec « Fixes #64 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
