---
id: C6
ordre: 49
titre: Vérifier les titres et descriptions
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/C6-verifier-titres
depend_de: C5, P-07, P-12
taille: M
maquette: docs/maquettes/C6.jpg
figma: 49:2343
issue: 84
---

# [C6] Vérifier les titres et descriptions

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/C6-verifier-titres` |

**Dépend de** : C5 (Vérifier les séquences), P-07 (Pipeline · Vérification et signature de l'archiveur), P-12 (Pipeline · Titres et descriptions proposés par un modèle local)  
**Débloque** : —

**Maquette** : `docs/maquettes/C6.jpg` · [Figma, node 49:2343](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=49-2343) · **Adresse** : `/archiveur/archives/{id}/verifier/titres`

## Pourquoi

Les titres proposés par l'IA sont relus et corrigés avant d'être publics.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/titres/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C6.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
   - Pour chaque séquence : titre, description, lieu, année, mots-clés, modifiables
   - Badge « Proposé par l'IA » ou « Validé », case « Validé »
3. Brancher l'API :
   - `PATCH /api/sequences/{id}`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Enregistrement automatique à la sortie du champ
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/verifier/titres/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/verifier/titres/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 7.** Le contexte est sourcé, jamais inventé.
- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C6.jpg` (textes, ordre, couleurs, polices)
- [ ] Le badge passe à « Validé » quand la case est cochée
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Badge selon l'état

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/titres
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C6`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C6 d'Eterna : « Vérifier les titres et descriptions » (issue #84).

1. Lis CLAUDE.md, puis docs/tickets/C6-verifier-titres.md en entier.
2. Regarde la maquette docs/maquettes/C6.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 49:2343), une seule fois.
3. Vérifie que ces tickets sont fermés : C5, P-07, P-12. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C6-verifier-titres
   python3 scripts/kanban.py statut C6 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/titres/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C6.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
      - Pour chaque séquence : titre, description, lieu, année, mots-clés, modifiables
      - Badge « Proposé par l'IA » ou « Validé », case « Validé »
   3) Brancher l'API :
      - `PATCH /api/sequences/{id}`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Enregistrement automatique à la sortie du champ
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 7, 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/titres
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C6): <résumé> (#84) »
   - git push -u origin feat/C6-verifier-titres
   - gh pr create --base main --title "feat(C6): Vérifier les titres et descriptions" avec le modèle de PR rempli et « Fixes #84 »
   - python3 scripts/kanban.py statut C6 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C6-verifier-titres`
2. `gh pr create --base main --title "feat(C6): Vérifier les titres et descriptions"`, avec « Fixes #84 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
