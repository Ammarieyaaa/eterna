---
id: A1
ordre: 11
titre: Connexion
type: feat
domaine: Interface
labels: prototype, front
priorite: P0
branche: feat/A1-connexion
depend_de: S-02, S-03
taille: S
maquette: docs/maquettes/A1.jpg
figma: 39:1497
issue: 46
---

# [A1] Connexion

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Interface | S (2 à 4 h) | `feat/A1-connexion` |

**Dépend de** : S-02 (Comptes, sessions et rôles (créateur, archiveur, admin)), S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : A4

**Maquette** : `docs/maquettes/A1.jpg` · [Figma, node 39:1497](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=39-1497) · **Adresse** : `/connexion`

## Pourquoi

La démo enchaîne une archiveuse puis une créatrice : il faut se connecter. (A1 passe en P0 pour cette raison.)

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(compte)/connexion/page.tsx` (mise en page : (compte) : logo et bouton « Créer un compte »). Reproduire `docs/maquettes/A1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Titre « Connexion », sous-titre « Pour chercher, acheter ou déposer des archives. »
   - « Continuer avec Google » et « Continuer avec Microsoft » : visibles mais désactivés, avec la mention « Bientôt » (connexion OAuth en perspective)
   - Séparateur « ou », champs E-mail et Mot de passe, case « Rester connecté », lien « Mot de passe oublié ? »
   - Bouton « Se connecter », lien « Pas encore de compte ? Créer un compte », lien « Accès équipe Eterna »
3. Brancher l'API :
   - `POST /api/comptes/connexion` {email, mot_de_passe, rester_connecte}
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Succès : créateur → `/` (ou `?suite=`), archiveur → `/archiveur`, admin → `/admin`
   - Erreur : « E-mail ou mot de passe incorrect. » sous le formulaire, sans dire lequel des deux est faux
   - 429 : « Trop d'essais. Réessayez dans une minute. »
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(compte)/connexion/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(compte)/connexion/page.test.tsx` : tests

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/A1.jpg` (textes, ordre, couleurs, polices)
- [ ] Les boutons Google et Microsoft ne font croire à rien : ils sont désactivés et marqués « Bientôt »
- [ ] La redirection dépend du rôle
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Message d'erreur générique en cas d'échec
- Redirection selon le rôle (API simulée)

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/connexion
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket A1`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket A1 d'Eterna : « Connexion » (issue #46).

1. Lis CLAUDE.md, puis docs/tickets/A1-connexion.md en entier.
2. Regarde la maquette docs/maquettes/A1.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 39:1497), une seule fois.
3. Vérifie que ces tickets sont fermés : S-02, S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/A1-connexion
   python3 scripts/kanban.py statut A1 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(compte)/connexion/page.tsx` (mise en page : (compte) : logo et bouton « Créer un compte »). Reproduire `docs/maquettes/A1.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Titre « Connexion », sous-titre « Pour chercher, acheter ou déposer des archives. »
      - « Continuer avec Google » et « Continuer avec Microsoft » : visibles mais désactivés, avec la mention « Bientôt » (connexion OAuth en perspective)
      - Séparateur « ou », champs E-mail et Mot de passe, case « Rester connecté », lien « Mot de passe oublié ? »
      - Bouton « Se connecter », lien « Pas encore de compte ? Créer un compte », lien « Accès équipe Eterna »
   3) Brancher l'API :
      - `POST /api/comptes/connexion` {email, mot_de_passe, rester_connecte}
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Succès : créateur → `/` (ou `?suite=`), archiveur → `/archiveur`, admin → `/admin`
      - Erreur : « E-mail ou mot de passe incorrect. » sous le formulaire, sans dire lequel des deux est faux
      - 429 : « Trop d'essais. Réessayez dans une minute. »
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/connexion
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(A1): <résumé> (#46) »
   - git push -u origin feat/A1-connexion
   - gh pr create --base main --title "feat(A1): Connexion" avec le modèle de PR rempli et « Fixes #46 »
   - python3 scripts/kanban.py statut A1 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/A1-connexion`
2. `gh pr create --base main --title "feat(A1): Connexion"`, avec « Fixes #46 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
