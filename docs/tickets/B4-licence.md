---
id: B4
ordre: 28
titre: Choisir une licence
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/B4-licence
depend_de: B3, P-09
taille: M
maquette: docs/maquettes/B4.jpg
figma: 44:1411
issue: 63
---

# [B4] Choisir une licence

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | M (½ à 1 jour) | `feat/B4-licence` |

**Dépend de** : B3 (Fiche séquence), P-09 (Pipeline · Licences, paiement simulé et partage 70/30)  
**Débloque** : B6, B5, B9

**Maquette** : `docs/maquettes/B4.jpg` · [Figma, node 44:1411](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=44-1411) · **Adresse** : `/sequences/{id}/licence`

## Pourquoi

Choisir son usage, voir le prix et qui reçoit quoi, avant de payer.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/sequences/[id]/licence/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Retour à la séquence », « Choisir votre licence », « <titre>, déposé par <archiveur> »
   - « Pour quel usage ? » : Documentaire (90 DT, en salle, à la télévision ou en ligne), Éducation et recherche (gratuit), Réseaux sociaux (40 DT, une publication)
   - « Ce que comprend cette licence »
   - Récapitulatif : séquence et extrait, usage, durée, territoire, total, « dont 63 DT pour <archiveur> et 27 DT pour Eterna »
   - Case « J'accepte les conditions de la licence » (lien vers A3), « Continuer vers le paiement »
   - Éducation : formulaire justificatif (établissement, statut, cours ou projet, fichier PDF ou photo) et « Envoyer ma demande »
3. Brancher l'API :
   - `POST /api/licences/devis` à chaque changement d'usage
   - `POST /api/licences`
   - Éducation : `POST /api/licences/education`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Non connecté → `/connexion?suite=` au moment de continuer
   - Tant que B5 n'existe pas (P1) : « Continuer vers le paiement » appelle `POST /api/licences/{id}/paiement` (simulé) puis va à B6 ; un bandeau dit « Paiement simulé pour la démo : aucune somme n'est prélevée. »
   - Éducation → B9
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/sequences/[id]/licence/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/sequences/[id]/licence/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B4.jpg` (textes, ordre, couleurs, polices)
- [ ] Le partage archiveur / Eterna vient de l'API (aucun calcul dans le navigateur)
- [ ] Bouton désactivé tant que la case n'est pas cochée
- [ ] Le caractère simulé du paiement est écrit à l'écran
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Changer d'usage met à jour le récapitulatif
- Bouton désactivé sans la case

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/sequences/<id>/licence
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B4`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B4 d'Eterna : « Choisir une licence » (issue #63).

1. Lis CLAUDE.md, puis docs/tickets/B4-licence.md en entier.
2. Regarde la maquette docs/maquettes/B4.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 44:1411), une seule fois.
3. Vérifie que ces tickets sont fermés : B3, P-09. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B4-licence
   python3 scripts/kanban.py statut B4 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/sequences/[id]/licence/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Retour à la séquence », « Choisir votre licence », « <titre>, déposé par <archiveur> »
      - « Pour quel usage ? » : Documentaire (90 DT, en salle, à la télévision ou en ligne), Éducation et recherche (gratuit), Réseaux sociaux (40 DT, une publication)
      - « Ce que comprend cette licence »
      - Récapitulatif : séquence et extrait, usage, durée, territoire, total, « dont 63 DT pour <archiveur> et 27 DT pour Eterna »
      - Case « J'accepte les conditions de la licence » (lien vers A3), « Continuer vers le paiement »
      - Éducation : formulaire justificatif (établissement, statut, cours ou projet, fichier PDF ou photo) et « Envoyer ma demande »
   3) Brancher l'API :
      - `POST /api/licences/devis` à chaque changement d'usage
      - `POST /api/licences`
      - Éducation : `POST /api/licences/education`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Non connecté → `/connexion?suite=` au moment de continuer
      - Tant que B5 n'existe pas (P1) : « Continuer vers le paiement » appelle `POST /api/licences/{id}/paiement` (simulé) puis va à B6 ; un bandeau dit « Paiement simulé pour la démo : aucune somme n'est prélevée. »
      - Éducation → B9
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/sequences/<id>/licence
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B4): <résumé> (#63) »
   - git push -u origin feat/B4-licence
   - gh pr create --base main --title "feat(B4): Choisir une licence" avec le modèle de PR rempli et « Fixes #63 »
   - python3 scripts/kanban.py statut B4 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B4-licence`
2. `gh pr create --base main --title "feat(B4): Choisir une licence"`, avec « Fixes #63 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
