---
id: C8
ordre: 50
titre: Confirmer les droits et accords
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/C8-confirmer-droits
depend_de: C4, P-07
taille: M
maquette: docs/maquettes/C8.jpg
figma: 51:2211
issue: 85
---

# [C8] Confirmer les droits et accords

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/C8-confirmer-droits` |

**Dépend de** : C4 (Préparation par l'IA), P-07 (Pipeline · Vérification et signature de l'archiveur)  
**Débloque** : —

**Maquette** : `docs/maquettes/C8.jpg` · [Figma, node 51:2211](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=51-2211) · **Adresse** : `/archiveur/archives/{id}/verifier/droits`

## Pourquoi

Les personnes filmées consentent : une séquence sans accord reste bloquée, même si tout le reste est validé.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/droits/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C8.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
   - Le détenteur des droits
   - Les personnes filmées par séquence et l'état de leur accord (accord, manquant, refusé), avec le document
   - Usages autorisés
   - Toujours interdit : voix clonée, doublage, entraînement d'IA
3. Brancher l'API :
   - `PATCH /api/sequences/{id}/accords`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Une séquence sans accord affiche « restera bloquée »
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/verifier/droits/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/verifier/droits/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 3.** Aucune voix clonée sans l'accord de la personne ; sous-titres par défaut.
- **Règle 4.** Aucune archive ne sert à entraîner un modèle sans accord séparé.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C8.jpg` (textes, ordre, couleurs, polices)
- [ ] Les interdits sont écrits en clair
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Message « restera bloquée »

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/droits
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C8`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C8 d'Eterna : « Confirmer les droits et accords » (issue #85).

1. Lis CLAUDE.md, puis docs/tickets/C8-confirmer-droits.md en entier.
2. Regarde la maquette docs/maquettes/C8.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 51:2211), une seule fois.
3. Vérifie que ces tickets sont fermés : C4, P-07. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C8-confirmer-droits
   python3 scripts/kanban.py statut C8 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/droits/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C8.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
      - Le détenteur des droits
      - Les personnes filmées par séquence et l'état de leur accord (accord, manquant, refusé), avec le document
      - Usages autorisés
      - Toujours interdit : voix clonée, doublage, entraînement d'IA
   3) Brancher l'API :
      - `PATCH /api/sequences/{id}/accords`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Une séquence sans accord affiche « restera bloquée »
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 1, 3, 4 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/droits
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C8): <résumé> (#85) »
   - git push -u origin feat/C8-confirmer-droits
   - gh pr create --base main --title "feat(C8): Confirmer les droits et accords" avec le modèle de PR rempli et « Fixes #85 »
   - python3 scripts/kanban.py statut C8 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C8-confirmer-droits`
2. `gh pr create --base main --title "feat(C8): Confirmer les droits et accords"`, avec « Fixes #85 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
