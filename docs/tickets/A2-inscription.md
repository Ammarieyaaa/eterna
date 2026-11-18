---
id: A2
ordre: 39
titre: Inscription
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/A2-inscription
depend_de: S-02, S-03
taille: M
maquette: docs/maquettes/A2.jpg
figma: 39:1560
issue: 74
---

# [A2] Inscription

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | M (½ à 1 jour) | `feat/A2-inscription` |

**Dépend de** : S-02 (Comptes, sessions et rôles (créateur, archiveur, admin)), S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : —

**Maquette** : `docs/maquettes/A2.jpg` · [Figma, node 39:1560](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=39-1560) · **Adresse** : `/inscription`

## Pourquoi

Créer un compte créateur ou archiveur, en acceptant les conditions qui correspondent au profil.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(compte)/inscription/page.tsx` (mise en page : (compte) : logo et bouton « Se connecter »). Reproduire `docs/maquettes/A2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Choix du profil : « Je cherche des archives » (créateur) ou « Je dépose des archives » (archiveur)
   - Nom, e-mail, mot de passe (8 caractères minimum) ; pour l'archiveur : organisation et téléphone (pour le code de signature)
   - Cases selon le profil : créateur → conditions des créateurs et confidentialité ; archiveur → conditions des archiveurs, confidentialité et « Je garantis détenir les droits des archives que je déposerai »
   - Liens vers A3 sur le bon onglet (`/conditions?onglet=createurs|archiveurs|confidentialite`)
3. Brancher l'API :
   - `POST /api/comptes/inscription`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Bouton désactivé tant que les cases ne sont pas cochées (l'API refuse aussi)
   - `?profil=archiveur` présélectionne le profil (lien de l'encart de B1)
   - Après : créateur → `/`, archiveur → `/archiveur`
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(compte)/inscription/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(compte)/inscription/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/A2.jpg` (textes, ordre, couleurs, polices)
- [ ] Impossible de créer un compte sans cocher les conditions du profil
- [ ] Les cases changent quand on change de profil
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Les cases changent avec le profil
- Bouton désactivé tant qu'une case manque

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/inscription
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket A2`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket A2 d'Eterna : « Inscription » (issue #74).

1. Lis CLAUDE.md, puis docs/tickets/A2-inscription.md en entier.
2. Regarde la maquette docs/maquettes/A2.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 39:1560), une seule fois.
3. Vérifie que ces tickets sont fermés : S-02, S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/A2-inscription
   python3 scripts/kanban.py statut A2 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(compte)/inscription/page.tsx` (mise en page : (compte) : logo et bouton « Se connecter »). Reproduire `docs/maquettes/A2.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Choix du profil : « Je cherche des archives » (créateur) ou « Je dépose des archives » (archiveur)
      - Nom, e-mail, mot de passe (8 caractères minimum) ; pour l'archiveur : organisation et téléphone (pour le code de signature)
      - Cases selon le profil : créateur → conditions des créateurs et confidentialité ; archiveur → conditions des archiveurs, confidentialité et « Je garantis détenir les droits des archives que je déposerai »
      - Liens vers A3 sur le bon onglet (`/conditions?onglet=createurs|archiveurs|confidentialite`)
   3) Brancher l'API :
      - `POST /api/comptes/inscription`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Bouton désactivé tant que les cases ne sont pas cochées (l'API refuse aussi)
      - `?profil=archiveur` présélectionne le profil (lien de l'encart de B1)
      - Après : créateur → `/`, archiveur → `/archiveur`
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/inscription
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(A2): <résumé> (#74) »
   - git push -u origin feat/A2-inscription
   - gh pr create --base main --title "feat(A2): Inscription" avec le modèle de PR rempli et « Fixes #74 »
   - python3 scripts/kanban.py statut A2 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/A2-inscription`
2. `gh pr create --base main --title "feat(A2): Inscription"`, avec « Fixes #74 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
