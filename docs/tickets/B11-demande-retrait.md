---
id: B11
ordre: 45
titre: Demander le retrait d'une vidéo
type: feat
domaine: Interface
labels: prototype, front, éthique
priorite: P1
branche: feat/B11-demande-retrait
depend_de: B3, P-11
taille: S
maquette: docs/maquettes/B11.jpg
figma: 66:3729
issue: 80
---

# [B11] Demander le retrait d'une vidéo

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | S (2 à 4 h) | `feat/B11-demande-retrait` |

**Dépend de** : B3 (Fiche séquence), P-11 (Pipeline · Demandes de retrait et signalements)  
**Débloque** : —

**Maquette** : `docs/maquettes/B11.jpg` · [Figma, node 66:3729](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=66-3729) · **Adresse** : `/sequences/{id}/retrait`

## Pourquoi

Une personne filmée sans son accord doit pouvoir faire bloquer la vidéo tout de suite, même sans compte.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/sequences/[id]/retrait/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B11.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Retour à la vidéo », « Demander le retrait d'une vidéo » et le texte d'explication
   - « Vous êtes » : la personne filmée, un proche de la personne filmée, une personne qui agit pour elle
   - Vidéo concernée, moment où vous apparaissez, votre message, pièce d'identité (« seulement pour vérifier la demande, puis supprimée »)
   - Case « Je certifie que ces informations sont exactes », « Envoyer la demande »
   - État envoyé : « Demande envoyée », suivi en 3 étapes (séquence bloquée dès maintenant, vérification par l'équipe Eterna, réponse par e-mail sous 72 h), « Retour à l'accueil »
3. Brancher l'API :
   - `POST /api/sequences/{id}/retrait` (multipart)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Bouton désactivé tant que la case n'est pas cochée
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/sequences/[id]/retrait/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/sequences/[id]/retrait/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B11.jpg` (textes, ordre, couleurs, polices)
- [ ] Accessible sans compte
- [ ] L'écran confirme que la séquence est bloquée immédiatement
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Passage à l'état envoyé

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/sequences/<id>/retrait
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B11`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B11 d'Eterna : « Demander le retrait d'une vidéo » (issue #80).

1. Lis CLAUDE.md, puis docs/tickets/B11-demande-retrait.md en entier.
2. Regarde la maquette docs/maquettes/B11.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 66:3729), une seule fois.
3. Vérifie que ces tickets sont fermés : B3, P-11. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B11-demande-retrait
   python3 scripts/kanban.py statut B11 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/sequences/[id]/retrait/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B11.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Retour à la vidéo », « Demander le retrait d'une vidéo » et le texte d'explication
      - « Vous êtes » : la personne filmée, un proche de la personne filmée, une personne qui agit pour elle
      - Vidéo concernée, moment où vous apparaissez, votre message, pièce d'identité (« seulement pour vérifier la demande, puis supprimée »)
      - Case « Je certifie que ces informations sont exactes », « Envoyer la demande »
      - État envoyé : « Demande envoyée », suivi en 3 étapes (séquence bloquée dès maintenant, vérification par l'équipe Eterna, réponse par e-mail sous 72 h), « Retour à l'accueil »
   3) Brancher l'API :
      - `POST /api/sequences/{id}/retrait` (multipart)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Bouton désactivé tant que la case n'est pas cochée
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 10 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/sequences/<id>/retrait
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B11): <résumé> (#80) »
   - git push -u origin feat/B11-demande-retrait
   - gh pr create --base main --title "feat(B11): Demander le retrait d'une vidéo" avec le modèle de PR rempli et « Fixes #80 »
   - python3 scripts/kanban.py statut B11 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B11-demande-retrait`
2. `gh pr create --base main --title "feat(B11): Demander le retrait d'une vidéo"`, avec « Fixes #80 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
