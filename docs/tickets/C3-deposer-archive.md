---
id: C3
ordre: 15
titre: Déposer une archive
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/C3-deposer-archive
depend_de: S-03, P-01
taille: M
maquette: docs/maquettes/C3.jpg
figma: 49:1825
issue: 50
---

# [C3] Déposer une archive

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | M (½ à 1 jour) | `feat/C3-deposer-archive` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-01 (Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur)  
**Débloque** : C4

**Maquette** : `docs/maquettes/C3.jpg` · [Figma, node 49:1825](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=49-1825) · **Adresse** : `/archiveur/deposer`

## Pourquoi

Premier geste de l'archiveur dans la démo : déposer, et choisir ce que l'IA prépare.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/archiveur/deposer/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Déposer une archive », « L'IA prépare, vous vérifiez et vous signez. Rien n'est publié sans votre accord. »
   - Zone « Glissez votre vidéo ou votre audio ici » (jusqu'à 4 Go), « Choisir un fichier » ; une fois choisi : nom, durée, « Votre original est gardé tel quel. »
   - Informations : titre, lieu, année, langues parlées, description
   - « Ce que l'IA doit préparer » (« Cochez ce que vous voulez. Vous vérifierez tout avant la publication. ») : Découper en séquences ; Créer les sous-titres + langues ; Proposer un titre et une description pour chaque séquence ; Proposer un prix pour chaque séquence ; Préparer une version restaurée (décochée par défaut)
   - Droits et accords : « Je détiens les droits de cette archive », « Les personnes filmées ont donné leur accord », « Ajouter les formulaires d'accord »
   - « Eterna garde 30 % de chaque licence vendue pour l'hébergement, la préparation par l'IA et le paiement sécurisé. Vous recevez les 70 % restants. »
   - Case « J'accepte les conditions de dépôt des archiveurs », bouton « Déposer et lancer la préparation »
3. Brancher l'API :
   - `POST /api/archives` (multipart, avec progression d'envoi)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Barre de progression pendant l'envoi ; erreur 422 affichée près du fichier
   - Succès → C4
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/archiveur/deposer/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/archiveur/deposer/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.
- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/C3.jpg` (textes, ordre, couleurs, polices)
- [ ] « Version restaurée » décochée par défaut
- [ ] Bouton désactivé sans fichier, sans droits ou sans conditions
- [ ] Les 30 % / 70 % sont écrits en clair
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Bouton désactivé tant qu'une condition manque
- Les options cochées sont envoyées

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/deposer
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket C3`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket C3 d'Eterna : « Déposer une archive » (issue #50).

1. Lis CLAUDE.md, puis docs/tickets/C3-deposer-archive.md en entier.
2. Regarde la maquette docs/maquettes/C3.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 49:1825), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/C3-deposer-archive
   python3 scripts/kanban.py statut C3 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/archiveur/deposer/page.tsx` (mise en page : archiveur). Reproduire `docs/maquettes/C3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Déposer une archive », « L'IA prépare, vous vérifiez et vous signez. Rien n'est publié sans votre accord. »
      - Zone « Glissez votre vidéo ou votre audio ici » (jusqu'à 4 Go), « Choisir un fichier » ; une fois choisi : nom, durée, « Votre original est gardé tel quel. »
      - Informations : titre, lieu, année, langues parlées, description
      - « Ce que l'IA doit préparer » (« Cochez ce que vous voulez. Vous vérifierez tout avant la publication. ») : Découper en séquences ; Créer les sous-titres + langues ; Proposer un titre et une description pour chaque séquence ; Proposer un prix pour chaque séquence ; Préparer une version restaurée (décochée par défaut)
      - Droits et accords : « Je détiens les droits de cette archive », « Les personnes filmées ont donné leur accord », « Ajouter les formulaires d'accord »
      - « Eterna garde 30 % de chaque licence vendue pour l'hébergement, la préparation par l'IA et le paiement sécurisé. Vous recevez les 70 % restants. »
      - Case « J'accepte les conditions de dépôt des archiveurs », bouton « Déposer et lancer la préparation »
   3) Brancher l'API :
      - `POST /api/archives` (multipart, avec progression d'envoi)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Barre de progression pendant l'envoi ; erreur 422 affichée près du fichier
      - Succès → C4
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 2, 8, 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/archiveur/deposer
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(C3): <résumé> (#50) »
   - git push -u origin feat/C3-deposer-archive
   - gh pr create --base main --title "feat(C3): Déposer une archive" avec le modèle de PR rempli et « Fixes #50 »
   - python3 scripts/kanban.py statut C3 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/C3-deposer-archive`
2. `gh pr create --base main --title "feat(C3): Déposer une archive"`, avec « Fixes #50 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
