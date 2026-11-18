---
id: B9
ordre: 44
titre: Demande éducation envoyée
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/B9-demande-envoyee
depend_de: B4, P-09
taille: S
maquette: docs/maquettes/B9.jpg
figma: 53:2696
issue: 79
---

# [B9] Demande éducation envoyée

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | S (2 à 4 h) | `feat/B9-demande-envoyee` |

**Dépend de** : B4 (Choisir une licence), P-09 (Pipeline · Licences, paiement simulé et partage 70/30)  
**Débloque** : —

**Maquette** : `docs/maquettes/B9.jpg` · [Figma, node 53:2696](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=53-2696) · **Adresse** : `/demandes/{id}`

## Pourquoi

Après l'envoi du justificatif, savoir où en est la demande et quand la réponse arrive.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/demandes/[id]/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B9.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Demande envoyée », « Nous vérifions votre justificatif. Vous recevrez la réponse par e-mail, en général sous 48 h. »
   - Suivi en 3 étapes : envoyée, vérification du justificatif, réponse par e-mail
   - Récapitulatif et statut
   - Une fois acceptée : « Télécharger la vidéo »
3. Brancher l'API :
   - `GET /api/licences/education/{id}`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Rafraîchir le statut au retour sur la page
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/demandes/[id]/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/demandes/[id]/page.test.tsx` : tests

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B9.jpg` (textes, ordre, couleurs, polices)
- [ ] Les 3 états (en attente, acceptée, refusée) sont prévus
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Affichage selon le statut

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/demandes/<id>
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B9`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B9 d'Eterna : « Demande éducation envoyée » (issue #79).

1. Lis CLAUDE.md, puis docs/tickets/B9-demande-envoyee.md en entier.
2. Regarde la maquette docs/maquettes/B9.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 53:2696), une seule fois.
3. Vérifie que ces tickets sont fermés : B4, P-09. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B9-demande-envoyee
   python3 scripts/kanban.py statut B9 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/demandes/[id]/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B9.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Demande envoyée », « Nous vérifions votre justificatif. Vous recevrez la réponse par e-mail, en général sous 48 h. »
      - Suivi en 3 étapes : envoyée, vérification du justificatif, réponse par e-mail
      - Récapitulatif et statut
      - Une fois acceptée : « Télécharger la vidéo »
   3) Brancher l'API :
      - `GET /api/licences/education/{id}`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Rafraîchir le statut au retour sur la page
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/demandes/<id>
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B9): <résumé> (#79) »
   - git push -u origin feat/B9-demande-envoyee
   - gh pr create --base main --title "feat(B9): Demande éducation envoyée" avec le modèle de PR rempli et « Fixes #79 »
   - python3 scripts/kanban.py statut B9 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B9-demande-envoyee`
2. `gh pr create --base main --title "feat(B9): Demande éducation envoyée"`, avec « Fixes #79 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
