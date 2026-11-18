---
id: B5
ordre: 41
titre: Paiement
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/B5-paiement
depend_de: B4, P-09
taille: M
maquette: docs/maquettes/B5.jpg
figma: 44:1688
issue: 76
---

# [B5] Paiement

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/B5-paiement` |

**Dépend de** : B4 (Choisir une licence), P-09 (Pipeline · Licences, paiement simulé et partage 70/30)  
**Débloque** : —

**Maquette** : `docs/maquettes/B5.jpg` · [Figma, node 44:1688](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=44-1688) · **Adresse** : `/paiement/{licenceId}`

## Pourquoi

Payer avec le moyen courant en Tunisie et ailleurs.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/paiement/[licenceId]/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B5.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Retour à la licence », « Paiement »
   - 4 moyens : Carte bancaire (Visa, Mastercard), e-DINAR (La Poste tunisienne), Flouci (code QR), PayPal
   - Formulaire selon le moyen
   - Récapitulatif de la commande
   - « Payer 90 DT », mention du paiement chiffré
3. Brancher l'API :
   - `POST /api/licences/{id}/paiement` {moyen}
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Bandeau « Paiement simulé pour la démo » ; les champs de carte ne sont **jamais** envoyés à l'API (aucun `name`, aucune soumission)
   - Succès → B6
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/paiement/[licenceId]/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/paiement/[licenceId]/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B5.jpg` (textes, ordre, couleurs, polices)
- [ ] Aucune donnée de carte ne quitte le navigateur (vérifié dans l'onglet Réseau)
- [ ] Le caractère simulé est écrit à l'écran
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Le corps envoyé à l'API ne contient que le moyen choisi

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/paiement/<id>
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B5`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B5 d'Eterna : « Paiement » (issue #76).

1. Lis CLAUDE.md, puis docs/tickets/B5-paiement.md en entier.
2. Regarde la maquette docs/maquettes/B5.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 44:1688), une seule fois.
3. Vérifie que ces tickets sont fermés : B4, P-09. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B5-paiement
   python3 scripts/kanban.py statut B5 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/paiement/[licenceId]/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B5.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Retour à la licence », « Paiement »
      - 4 moyens : Carte bancaire (Visa, Mastercard), e-DINAR (La Poste tunisienne), Flouci (code QR), PayPal
      - Formulaire selon le moyen
      - Récapitulatif de la commande
      - « Payer 90 DT », mention du paiement chiffré
   3) Brancher l'API :
      - `POST /api/licences/{id}/paiement` {moyen}
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Bandeau « Paiement simulé pour la démo » ; les champs de carte ne sont **jamais** envoyés à l'API (aucun `name`, aucune soumission)
      - Succès → B6
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/paiement/<id>
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B5): <résumé> (#76) »
   - git push -u origin feat/B5-paiement
   - gh pr create --base main --title "feat(B5): Paiement" avec le modèle de PR rempli et « Fixes #76 »
   - python3 scripts/kanban.py statut B5 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B5-paiement`
2. `gh pr create --base main --title "feat(B5): Paiement"`, avec « Fixes #76 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
