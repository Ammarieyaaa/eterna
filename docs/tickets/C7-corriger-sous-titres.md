---
id: C7
ordre: 25
titre: Corriger les sous-titres
type: feat
domaine: Interface
labels: prototype, front, langues
priorite: P0
branche: feat/C7-corriger-sous-titres
depend_de: C4, P-07
taille: L
maquette: docs/maquettes/C7.jpg
figma: 51:2037
issue: 60
---

# [C7] Corriger les sous-titres

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | L (1 à 2 jours) | `feat/C7-corriger-sous-titres` |

**Dépend de** : C4 (Préparation par l'IA), P-07 (Pipeline · Vérification et signature de l'archiveur)  
**Débloque** : C10

**Maquette** : `docs/maquettes/C7.jpg` · [Figma, node 51:2037](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=51-2037) · **Adresse** : `/archiveur/archives/{id}/verifier/sous-titres`

## Pourquoi

C'est le moment « l'humain décide » de la démo : l'archiveur corrige ce que l'IA n'a pas bien compris.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/sous-titres/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C7.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
   - « Corrigez les sous-titres », « Séquence 1 sur 12. Les mots dont l'IA n'est pas sûre sont signalés en orange. »
   - Lecteur ; à côté, ligne par ligne : timecode, texte original (sens de lecture de droite à gauche pour l'arabe et la derja), sous-titre modifiable
   - Mot incertain surligné en orange (`#A8650A`) avec « Mot incertain : « … ». Écoutez et corrigez si besoin. »
   - Langue des sous-titres (« Les sous-titres anglais seront relus après le français. »)
   - Case « J'ai relu les sous-titres de cette séquence », navigation entre séquences
3. Brancher l'API :
   - `GET /api/sequences/{id}/sous-titres?langue=`
   - `PATCH /api/sequences/{id}/sous-titres` (lignes corrigées, `relu=true`)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Clic sur une ligne → le lecteur joue ce passage
   - « Valider et continuer » désactivé tant que la case n'est pas cochée
   - Cette étape n'existe que si l'archiveur a demandé des sous-titres
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/archives/[id]/verifier/sous-titres/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/archives/[id]/verifier/sous-titres/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 3.** Aucune voix clonée sans l'accord de la personne ; sous-titres par défaut.
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.
- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C7.jpg` (textes, ordre, couleurs, polices)
- [ ] Le texte arabe s'affiche de droite à gauche (`dir="rtl"`)
- [ ] Les mots incertains sont en orange, pas en rouge
- [ ] Le jaune n'est utilisé que sur la vidéo
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Texte arabe en `dir=rtl`
- Bouton désactivé sans la case

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/sous-titres
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C7`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C7 d'Eterna : « Corriger les sous-titres » (issue #60).

1. Lis CLAUDE.md, puis docs/tickets/C7-corriger-sous-titres.md en entier.
2. Regarde la maquette docs/maquettes/C7.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 51:2037), une seule fois.
3. Vérifie que ces tickets sont fermés : C4, P-07. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C7-corriger-sous-titres
   python3 scripts/kanban.py statut C7 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/archives/[id]/verifier/sous-titres/page.tsx` (mise en page : archiveur, en-tête de vérification). Reproduire `docs/maquettes/C7.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Vérification de « … » : fil d'étapes Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature ; « Enregistrer et quitter » ; en bas « Étape précédente » et « Valider et continuer »
      - « Corrigez les sous-titres », « Séquence 1 sur 12. Les mots dont l'IA n'est pas sûre sont signalés en orange. »
      - Lecteur ; à côté, ligne par ligne : timecode, texte original (sens de lecture de droite à gauche pour l'arabe et la derja), sous-titre modifiable
      - Mot incertain surligné en orange (`#A8650A`) avec « Mot incertain : « … ». Écoutez et corrigez si besoin. »
      - Langue des sous-titres (« Les sous-titres anglais seront relus après le français. »)
      - Case « J'ai relu les sous-titres de cette séquence », navigation entre séquences
   3) Brancher l'API :
      - `GET /api/sequences/{id}/sous-titres?langue=`
      - `PATCH /api/sequences/{id}/sous-titres` (lignes corrigées, `relu=true`)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Clic sur une ligne → le lecteur joue ce passage
      - « Valider et continuer » désactivé tant que la case n'est pas cochée
      - Cette étape n'existe que si l'archiveur a demandé des sous-titres
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 3, 6, 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/archives/<id>/verifier/sous-titres
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C7): <résumé> (#60) »
   - git push -u origin feat/C7-corriger-sous-titres
   - gh pr create --base main --title "feat(C7): Corriger les sous-titres" avec le modèle de PR rempli et « Fixes #60 »
   - python3 scripts/kanban.py statut C7 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C7-corriger-sous-titres`
2. `gh pr create --base main --title "feat(C7): Corriger les sous-titres"`, avec « Fixes #60 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
