---
id: B1
ordre: 22
titre: Accueil
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/B1-accueil
depend_de: S-03, P-08
taille: M
maquette: docs/maquettes/B1.jpg
figma: 44:726
issue: 57
---

# [B1] Accueil

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | M (½ à 1 jour) | `feat/B1-accueil` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page), P-08 (Pipeline · Recherche par le sens avec « pourquoi ce résultat »)  
**Débloque** : —

**Maquette** : `docs/maquettes/B1.jpg` · [Figma, node 44:726](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=44-726) · **Adresse** : `/`

## Pourquoi

Premier écran de la démo : on comprend en une phrase ce qu'est Eterna, et on cherche avec ses mots.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/page.tsx` (mise en page : (site) : en-tête sans barre de recherche). Reproduire `docs/maquettes/B1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - « Retrouvez la scène exacte. » et « Des archives filmées de toute la francophonie. Décrivez ce que vous cherchez avec vos mots, regardez, puis obtenez la licence. »
   - Grande barre de recherche ; la phrase d'exemple change toutes les 3 s (« un marché à Dakar en 1974 », « la neige à Montréal », « un carnaval en Haïti », « des chants kabyles »), sans animation si l'utilisateur a demandé moins de mouvement
   - Exemples cliquables sous la barre
   - « Explorer les archives » : listes Par région, Par langue, Par thème (liens vers `/recherche` avec le filtre)
   - « Ajoutées cette semaine » : 3 vraies séquences et « Tout voir »
   - 3 étapes « Comment obtenir une séquence » et un encart pour les archiveurs (→ `/inscription?profil=archiveur`)
3. Brancher l'API :
   - `GET /api/recherche/recentes?limite=3`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Entrée ou « Chercher » → `/recherche?q=…`
   - Un exemple → `/recherche?q=<exemple>`
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B1.jpg` (textes, ordre, couleurs, polices)
- [ ] Pas de barre de recherche dans l'en-tête sur cette page
- [ ] Les séquences affichées viennent de l'API (aucune donnée écrite en dur)
- [ ] Peu d'images : une petite vignette par séquence, pas de grande photo
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- La recherche envoie vers `/recherche?q=`
- La phrase d'exemple ne change pas avec `prefers-reduced-motion`

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B1`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B1 d'Eterna : « Accueil » (issue #57).

1. Lis CLAUDE.md, puis docs/tickets/B1-accueil.md en entier.
2. Regarde la maquette docs/maquettes/B1.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 44:726), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03, P-08. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B1-accueil
   python3 scripts/kanban.py statut B1 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/page.tsx` (mise en page : (site) : en-tête sans barre de recherche). Reproduire `docs/maquettes/B1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - « Retrouvez la scène exacte. » et « Des archives filmées de toute la francophonie. Décrivez ce que vous cherchez avec vos mots, regardez, puis obtenez la licence. »
      - Grande barre de recherche ; la phrase d'exemple change toutes les 3 s (« un marché à Dakar en 1974 », « la neige à Montréal », « un carnaval en Haïti », « des chants kabyles »), sans animation si l'utilisateur a demandé moins de mouvement
      - Exemples cliquables sous la barre
      - « Explorer les archives » : listes Par région, Par langue, Par thème (liens vers `/recherche` avec le filtre)
      - « Ajoutées cette semaine » : 3 vraies séquences et « Tout voir »
      - 3 étapes « Comment obtenir une séquence » et un encart pour les archiveurs (→ `/inscription?profil=archiveur`)
   3) Brancher l'API :
      - `GET /api/recherche/recentes?limite=3`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Entrée ou « Chercher » → `/recherche?q=…`
      - Un exemple → `/recherche?q=<exemple>`
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 1 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B1): <résumé> (#57) »
   - git push -u origin feat/B1-accueil
   - gh pr create --base main --title "feat(B1): Accueil" avec le modèle de PR rempli et « Fixes #57 »
   - python3 scripts/kanban.py statut B1 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B1-accueil`
2. `gh pr create --base main --title "feat(B1): Accueil"`, avec « Fixes #57 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
