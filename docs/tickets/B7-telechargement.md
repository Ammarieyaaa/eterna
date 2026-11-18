---
id: B7
ordre: 42
titre: Télécharger la vidéo en haute qualité
type: feat
domaine: Interface
labels: prototype, front, éthique
priorite: P1
branche: feat/B7-telechargement
depend_de: B6, P-10
taille: M
maquette: docs/maquettes/B7.jpg
figma: 44:1917
issue: 77
---

# [B7] Télécharger la vidéo en haute qualité

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/B7-telechargement` |

**Dépend de** : B6 (Licence obtenue), P-10 (Pipeline · Téléchargement de la vidéo en haute qualité)  
**Débloque** : —

**Maquette** : `docs/maquettes/B7.jpg` · [Figma, node 44:1917](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=44-1917) · **Adresse** : `/licences/{id}/telechargement`

## Pourquoi

Récupérer le fichier exactement comme on en a besoin pour le montage.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/licences/[id]/telechargement/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B7.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Qualité : originale, HD 1080p, web 720p (avec la taille)
   - Sous-titres : incrustés, fichier .srt, sans ; et leur langue
   - Durée : séquence exacte ou avec 5 s de marge
   - Version restaurée par l'IA (option, seulement si l'archiveur l'a autorisée), livrée à côté de l'original et marquée « restaurée par IA »
   - Résumé du fichier et « Télécharger »
3. Brancher l'API :
   - `GET /api/licences/{id}/telechargement/options`
   - `POST /api/licences/{id}/telechargement` puis lien signé
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Pendant la préparation du fichier : progression ; puis téléchargement automatique
   - Licence expirée ou suspendue : message et lien vers Mon espace
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/licences/[id]/telechargement/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/licences/[id]/telechargement/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B7.jpg` (textes, ordre, couleurs, polices)
- [ ] L'option restaurée n'apparaît pas si l'archiveur ne l'a pas autorisée
- [ ] Le lien expire (5 min) : un nouveau clic en redemande un
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Options masquées selon l'API

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/licences/<id>/telechargement
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B7`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B7 d'Eterna : « Télécharger la vidéo en haute qualité » (issue #77).

1. Lis CLAUDE.md, puis docs/tickets/B7-telechargement.md en entier.
2. Regarde la maquette docs/maquettes/B7.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 44:1917), une seule fois.
3. Vérifie que ces tickets sont fermés : B6, P-10. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B7-telechargement
   python3 scripts/kanban.py statut B7 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/licences/[id]/telechargement/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B7.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Qualité : originale, HD 1080p, web 720p (avec la taille)
      - Sous-titres : incrustés, fichier .srt, sans ; et leur langue
      - Durée : séquence exacte ou avec 5 s de marge
      - Version restaurée par l'IA (option, seulement si l'archiveur l'a autorisée), livrée à côté de l'original et marquée « restaurée par IA »
      - Résumé du fichier et « Télécharger »
   3) Brancher l'API :
      - `GET /api/licences/{id}/telechargement/options`
      - `POST /api/licences/{id}/telechargement` puis lien signé
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Pendant la préparation du fichier : progression ; puis téléchargement automatique
      - Licence expirée ou suspendue : message et lien vers Mon espace
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 2, 10 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/licences/<id>/telechargement
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B7): <résumé> (#77) »
   - git push -u origin feat/B7-telechargement
   - gh pr create --base main --title "feat(B7): Télécharger la vidéo en haute qualité" avec le modèle de PR rempli et « Fixes #77 »
   - python3 scripts/kanban.py statut B7 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B7-telechargement`
2. `gh pr create --base main --title "feat(B7): Télécharger la vidéo en haute qualité"`, avec « Fixes #77 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
