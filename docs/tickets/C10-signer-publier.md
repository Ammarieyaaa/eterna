---
id: C10
ordre: 26
titre: Signer et publier
type: feat
domaine: Interface
labels: prototype, front, éthique
priorite: P0
branche: feat/C10-signer-publier
depend_de: C7, P-07
taille: M
maquette: docs/maquettes/C10.jpg
figma: 51:2664
issue: 61
---

# [C10] Signer et publier

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | M (½ à 1 jour) | `feat/C10-signer-publier` |

**Dépend de** : C7 (Corriger les sous-titres), P-07 (Pipeline · Vérification et signature de l'archiveur)  
**Débloque** : CD-03, CI-05, C11

**Maquette** : `docs/maquettes/C10.jpg` · [Figma, node 51:2664](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=51-2664) · **Adresse** : `/archiveur/archives/{id}/verifier/signer`

## Pourquoi

L'archiveur signe et engage sa responsabilité : sans signature, rien n'est publié. C'est la fin du parcours archiveur dans la démo.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/signer/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C10.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
   - « Signez et publiez », « Votre signature confirme que vous avez tout vérifié. Elle engage votre responsabilité. »
   - Ce que vous publiez : séquences publiées, séquences bloquées (accord manquant), titres et descriptions relus, sous-titres relus, prix, usages
   - Tant que C5, C6, C8 ou C9 n'existent pas (P1) : une case par étape non encore validée dans ce récapitulatif (« J'ai vérifié le découpage », « … les droits et accords », « … les prix proposés »)
   - Votre engagement : le texte exact de la maquette, avec le nom et l'organisation
   - Case « Je certifie l'exactitude de ces informations », « Votre nom complet », « Code reçu par SMS au +216 •• ••• 482 », « Renvoyer le code »
   - « Une attestation datée et signée sera créée et gardée dans l'historique de l'archive. », bouton « Signer et publier »
3. Brancher l'API :
   - `GET /api/archives/{id}/verification`
   - `POST /api/archives/{id}/signature/code`
   - `POST /api/archives/{id}/signature`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Mode démo : bandeau « Mode démo : code simulé, aucun SMS envoyé » et le code affiché
   - Bouton désactivé tant que la case, le nom et les 6 chiffres manquent
   - 409 → indique l'étape non validée ; succès → C11 (ou C2 tant que C11 n'existe pas)
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/verifier/signer/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/verifier/signer/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 9.** Rien n'est publié sans la signature de l'archiveur (case, nom, code) ; la signature crée une attestation datée, inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C10.jpg` (textes, ordre, couleurs, polices)
- [ ] Le texte d'engagement est identique à la maquette
- [ ] Le mode démo est annoncé, jamais caché
- [ ] Impossible de publier sans case, nom et code
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Bouton désactivé tant qu'un des trois manque
- Message d'erreur sur 409

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/signer
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C10`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C10 d'Eterna : « Signer et publier » (issue #61).

1. Lis CLAUDE.md, puis docs/tickets/C10-signer-publier.md en entier.
2. Regarde la maquette docs/maquettes/C10.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 51:2664), une seule fois.
3. Vérifie que ces tickets sont fermés : C7, P-07. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C10-signer-publier
   python3 scripts/kanban.py statut C10 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/signer/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C10.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
      - « Signez et publiez », « Votre signature confirme que vous avez tout vérifié. Elle engage votre responsabilité. »
      - Ce que vous publiez : séquences publiées, séquences bloquées (accord manquant), titres et descriptions relus, sous-titres relus, prix, usages
      - Tant que C5, C6, C8 ou C9 n'existent pas (P1) : une case par étape non encore validée dans ce récapitulatif (« J'ai vérifié le découpage », « … les droits et accords », « … les prix proposés »)
      - Votre engagement : le texte exact de la maquette, avec le nom et l'organisation
      - Case « Je certifie l'exactitude de ces informations », « Votre nom complet », « Code reçu par SMS au +216 •• ••• 482 », « Renvoyer le code »
      - « Une attestation datée et signée sera créée et gardée dans l'historique de l'archive. », bouton « Signer et publier »
   3) Brancher l'API :
      - `GET /api/archives/{id}/verification`
      - `POST /api/archives/{id}/signature/code`
      - `POST /api/archives/{id}/signature`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Mode démo : bandeau « Mode démo : code simulé, aucun SMS envoyé » et le code affiché
      - Bouton désactivé tant que la case, le nom et les 6 chiffres manquent
      - 409 → indique l'étape non validée ; succès → C11 (ou C2 tant que C11 n'existe pas)
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 1, 9, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/signer
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C10): <résumé> (#61) »
   - git push -u origin feat/C10-signer-publier
   - gh pr create --base main --title "feat(C10): Signer et publier" avec le modèle de PR rempli et « Fixes #61 »
   - python3 scripts/kanban.py statut C10 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C10-signer-publier`
2. `gh pr create --base main --title "feat(C10): Signer et publier"`, avec « Fixes #61 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
