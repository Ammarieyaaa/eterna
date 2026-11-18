---
id: A4
ordre: 56
titre: Code de sécurité (équipe Eterna)
type: feat
domaine: Interface
labels: prototype, front, éthique
priorite: Perspective
branche: feat/A4-code-securite
depend_de: S-02, A1
taille: S
maquette: docs/maquettes/A4.jpg
figma: 57:2982
issue: 91
---

# [A4] Code de sécurité (équipe Eterna)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Interface | S (2 à 4 h) | `feat/A4-code-securite` |

**Dépend de** : S-02 (Comptes, sessions et rôles (créateur, archiveur, admin)), A1 (Connexion)  
**Débloque** : —

**Maquette** : `docs/maquettes/A4.jpg` · [Figma, node 57:2982](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=57-2982) · **Adresse** : `/equipe/code`

## Pourquoi

Les comptes de l'équipe ont accès aux justificatifs et aux décisions : un second facteur (code reçu par SMS) protège l'espace admin.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(compte)/equipe/code/page.tsx` (mise en page : (compte) : logo seul). Reproduire `docs/maquettes/A4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Titre « Code de sécurité », « Ce compte fait partie de l'équipe Eterna. Entrez le code envoyé sur votre téléphone. »
   - 6 cases de code, « Renvoyer le code », « Valider »
3. Brancher l'API :
   - Routes à ajouter à S-02 : `POST /api/comptes/code` et `POST /api/comptes/code/verification`
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Code juste → `/admin` ; faux → message ; 5 essais maximum
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(compte)/equipe/code/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(compte)/equipe/code/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/A4.jpg` (textes, ordre, couleurs, polices)
- [ ] Sans code valide, aucune route /admin n'est accessible
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Saisie et collage d'un code à 6 chiffres

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/equipe/code
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket A4`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket A4 d'Eterna : « Code de sécurité (équipe Eterna) » (issue #91).

1. Lis CLAUDE.md, puis docs/tickets/A4-code-securite.md en entier.
2. Regarde la maquette docs/maquettes/A4.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 57:2982), une seule fois.
3. Vérifie que ces tickets sont fermés : S-02, A1. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/A4-code-securite
   python3 scripts/kanban.py statut A4 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(compte)/equipe/code/page.tsx` (mise en page : (compte) : logo seul). Reproduire `docs/maquettes/A4.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Titre « Code de sécurité », « Ce compte fait partie de l'équipe Eterna. Entrez le code envoyé sur votre téléphone. »
      - 6 cases de code, « Renvoyer le code », « Valider »
   3) Brancher l'API :
      - Routes à ajouter à S-02 : `POST /api/comptes/code` et `POST /api/comptes/code/verification`
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Code juste → `/admin` ; faux → message ; 5 essais maximum
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/equipe/code
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(A4): <résumé> (#91) »
   - git push -u origin feat/A4-code-securite
   - gh pr create --base main --title "feat(A4): Code de sécurité (équipe Eterna)" avec le modèle de PR rempli et « Fixes #91 »
   - python3 scripts/kanban.py statut A4 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/A4-code-securite`
2. `gh pr create --base main --title "feat(A4): Code de sécurité (équipe Eterna)"`, avec « Fixes #91 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
