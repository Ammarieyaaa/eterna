---
id: B2
ordre: 23
titre: Résultats de recherche
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/B2-resultats
depend_de: S-03, P-08
taille: M
maquette: docs/maquettes/B2.jpg
figma: 44:915
issue: 58
---

# [B2] Résultats de recherche

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | M (½ à 1 jour) | `feat/B2-resultats` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-08 (Pipeline · Recherche par le sens avec « pourquoi ce résultat »)  
**Débloque** : B3

**Maquette** : `docs/maquettes/B2.jpg` · [Figma, node 44:915](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=44-915) · **Adresse** : `/recherche?q=…`

## Pourquoi

Comparer les séquences trouvées et comprendre pourquoi chacune est là.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/recherche/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - La requête dans une barre « Chercher », « N séquences trouvées », tri « les plus proches de votre recherche »
   - Filtres à gauche : Usage autorisé, Région, Langue, Époque (de, à), « Effacer les filtres »
   - Composant `Resultat` : vignette, titre, lieu, année, langue et durée (Archivo Narrow), **phrase trouvée en Newsreader avec les mots communs en gras**, « Accord des personnes filmées », « dès 40 DT », « Gratuit pour l'éducation », favori
   - Pagination « Page 1 sur N »
3. Brancher l'API :
   - `GET /api/recherche?q=&usage=&region=&langue=&de=&a=&page=`
   - Favori : `POST/DELETE /api/favoris/{sequence_id}` (connecté seulement ; sinon → `/connexion?suite=`)
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Les filtres mettent à jour l'URL (lien partageable) et la liste
   - Clic sur un résultat → `/sequences/{id}`
   - Aucun résultat : « Aucune séquence ne correspond. Essayez d'autres mots. » et 3 exemples
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/recherche/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/recherche/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B2.jpg` (textes, ordre, couleurs, polices)
- [ ] Les mots communs sont en gras dans la phrase trouvée
- [ ] Les filtres sont dans l'URL
- [ ] Aucune séquence bloquée ne peut apparaître (l'API les exclut ; l'interface n'a pas de filtre à contourner)
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Mise en gras des mots communs
- Les filtres modifient l'URL

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/recherche
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B2`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B2 d'Eterna : « Résultats de recherche » (issue #58).

1. Lis CLAUDE.md, puis docs/tickets/B2-resultats.md en entier.
2. Regarde la maquette docs/maquettes/B2.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 44:915), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-08. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B2-resultats
   python3 scripts/kanban.py statut B2 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/recherche/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - La requête dans une barre « Chercher », « N séquences trouvées », tri « les plus proches de votre recherche »
      - Filtres à gauche : Usage autorisé, Région, Langue, Époque (de, à), « Effacer les filtres »
      - Composant `Resultat` : vignette, titre, lieu, année, langue et durée (Archivo Narrow), **phrase trouvée en Newsreader avec les mots communs en gras**, « Accord des personnes filmées », « dès 40 DT », « Gratuit pour l'éducation », favori
      - Pagination « Page 1 sur N »
   3) Brancher l'API :
      - `GET /api/recherche?q=&usage=&region=&langue=&de=&a=&page=`
      - Favori : `POST/DELETE /api/favoris/{sequence_id}` (connecté seulement ; sinon → `/connexion?suite=`)
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Les filtres mettent à jour l'URL (lien partageable) et la liste
      - Clic sur un résultat → `/sequences/{id}`
      - Aucun résultat : « Aucune séquence ne correspond. Essayez d'autres mots. » et 3 exemples
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 1, 6 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/recherche
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B2): <résumé> (#58) »
   - git push -u origin feat/B2-resultats
   - gh pr create --base main --title "feat(B2): Résultats de recherche" avec le modèle de PR rempli et « Fixes #58 »
   - python3 scripts/kanban.py statut B2 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B2-resultats`
2. `gh pr create --base main --title "feat(B2): Résultats de recherche"`, avec « Fixes #58 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
