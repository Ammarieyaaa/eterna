---
id: B3
ordre: 24
titre: Fiche séquence
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/B3-fiche-sequence
depend_de: B2, P-08
taille: L
maquette: docs/maquettes/B3.jpg
figma: 34:1397
issue: 59
---

# [B3] Fiche séquence

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | L (1 à 2 jours) | `feat/B3-fiche-sequence` |

**Dépend de** : B2 (Résultats de recherche), P-08 (Pipeline · Recherche par le sens avec « pourquoi ce résultat »)  
**Débloque** : B4, B11

**Maquette** : `docs/maquettes/B3.jpg` · [Figma, node 34:1397](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=34-1397) · **Adresse** : `/sequences/{id}`

## Pourquoi

Regarder la séquence avant de l'acheter, lire ce qui est dit, connaître les droits.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/sequences/[id]/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Retour aux résultats »
   - Lecteur : aperçu filigrané « Aperçu Eterna, basse qualité », sous-titres en jaune `#F5D547`, choix de la langue des sous-titres, temps « 0:34 / 1:40 »
   - 3 onglets : Transcription (lignes avec timecode, ligne active surlignée pendant la lecture, mention « Texte proposé par l'IA et vérifié par … »), Droits (ce qu'on peut faire, ce qu'on ne peut pas faire), Vidéos similaires
   - À droite : titre, lieu et année, langue et durée, « <Archiveur> a déposé ce film », « Accord des personnes filmées » et le détail, « À partir de 40 DT selon votre usage », « Gratuit pour l'éducation, sur justificatif », « <Archiveur> reçoit 70 % de chaque licence », boutons « Choisir une licence » et « Ajouter aux favoris »
   - « Vous apparaissez dans cette vidéo ? Demander le retrait » (→ B11)
3. Brancher l'API :
   - `GET /api/sequences/{id}`
   - Sous-titres : `GET /api/sequences/{id}/sous-titres.vtt?langue=`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Clic sur une ligne de transcription → le lecteur va à ce timecode
   - « Choisir une licence » → `/sequences/{id}/licence`
   - Séquence invisible → page 404 « Cette séquence n'est pas disponible. »
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/sequences/[id]/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/sequences/[id]/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.
- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B3.jpg` (textes, ordre, couleurs, polices)
- [ ] Le jaune n'est utilisé que pour les sous-titres sur la vidéo
- [ ] La part de 70 % de l'archiveur est visible
- [ ] La mention « proposé par l'IA et vérifié par … » est visible
- [ ] Le lien de retrait est visible sans compte
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Clic sur une ligne → `currentTime` du lecteur
- 404 si l'API répond 404

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/sequences/<id>
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B3`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B3 d'Eterna : « Fiche séquence » (issue #59).

1. Lis CLAUDE.md, puis docs/tickets/B3-fiche-sequence.md en entier.
2. Regarde la maquette docs/maquettes/B3.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 34:1397), une seule fois.
3. Vérifie que ces tickets sont fermés : B2, P-08. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B3-fiche-sequence
   python3 scripts/kanban.py statut B3 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/sequences/[id]/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Retour aux résultats »
      - Lecteur : aperçu filigrané « Aperçu Eterna, basse qualité », sous-titres en jaune `#F5D547`, choix de la langue des sous-titres, temps « 0:34 / 1:40 »
      - 3 onglets : Transcription (lignes avec timecode, ligne active surlignée pendant la lecture, mention « Texte proposé par l'IA et vérifié par … »), Droits (ce qu'on peut faire, ce qu'on ne peut pas faire), Vidéos similaires
      - À droite : titre, lieu et année, langue et durée, « <Archiveur> a déposé ce film », « Accord des personnes filmées » et le détail, « À partir de 40 DT selon votre usage », « Gratuit pour l'éducation, sur justificatif », « <Archiveur> reçoit 70 % de chaque licence », boutons « Choisir une licence » et « Ajouter aux favoris »
      - « Vous apparaissez dans cette vidéo ? Demander le retrait » (→ B11)
   3) Brancher l'API :
      - `GET /api/sequences/{id}`
      - Sous-titres : `GET /api/sequences/{id}/sous-titres.vtt?langue=`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Clic sur une ligne de transcription → le lecteur va à ce timecode
      - « Choisir une licence » → `/sequences/{id}/licence`
      - Séquence invisible → page 404 « Cette séquence n'est pas disponible. »
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 1, 2, 6, 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/sequences/<id>
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B3): <résumé> (#59) »
   - git push -u origin feat/B3-fiche-sequence
   - gh pr create --base main --title "feat(B3): Fiche séquence" avec le modèle de PR rempli et « Fixes #59 »
   - python3 scripts/kanban.py statut B3 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B3-fiche-sequence`
2. `gh pr create --base main --title "feat(B3): Fiche séquence"`, avec « Fixes #59 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
