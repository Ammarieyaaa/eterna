---
id: B10
ordre: 57
titre: Paramètres du compte
type: feat
domaine: Interface
labels: prototype, front
priorite: Perspective
branche: feat/B10-parametres-compte
depend_de: S-02, S-03
taille: M
maquette: docs/maquettes/B10.jpg
figma: 56:2764
issue: 92
---

# [B10] Paramètres du compte

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **Perspective** | — | Interface | M (½ à 1 jour) | `feat/B10-parametres-compte` |

**Dépend de** : S-02 (Comptes, sessions et rôles (créateur, archiveur, admin)), S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : —

**Maquette** : `docs/maquettes/B10.jpg` · [Figma, node 56:2764](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=56-2764) · **Adresse** : `/compte/parametres`

## Pourquoi

Gérer son compte, ses données et sa confidentialité.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(site)/compte/parametres/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B10.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Profil, connexion et sécurité, paiement, notifications
   - Confidentialité : « Télécharger mes données », « Supprimer mon compte »
   - Se déconnecter
3. Brancher l'API :
   - `PATCH /api/comptes/moi`
   - Export et suppression du compte : routes à ajouter
   - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
4. Interactions :
   - Suppression : confirmation en deux étapes ; les licences en cours restent valables pour les diffuseurs
5. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
6. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(site)/compte/parametres/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(site)/compte/parametres/page.test.tsx` : tests

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/B10.jpg` (textes, ordre, couleurs, polices)
- [ ] Export des données en JSON
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Confirmation de suppression

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/compte/parametres
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket B10`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket B10 d'Eterna : « Paramètres du compte » (issue #92).

1. Lis CLAUDE.md, puis docs/tickets/B10-parametres-compte.md en entier.
2. Regarde la maquette docs/maquettes/B10.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 56:2764), une seule fois.
3. Vérifie que ces tickets sont fermés : S-02, S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/B10-parametres-compte
   python3 scripts/kanban.py statut B10 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(site)/compte/parametres/page.tsx` (mise en page : (site)). Reproduire `docs/maquettes/B10.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Profil, connexion et sécurité, paiement, notifications
      - Confidentialité : « Télécharger mes données », « Supprimer mon compte »
      - Se déconnecter
   3) Brancher l'API :
      - `PATCH /api/comptes/moi`
      - Export et suppression du compte : routes à ajouter
      - si une route manque, l'ajouter côté backend dans ce ticket, avec son test et ses contrôles de rôle
   4) Interactions :
      - Suppression : confirmation en deux étapes ; les licences en cours restent valables pour les diffuseurs
   5) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   6) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/compte/parametres
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(B10): <résumé> (#92) »
   - git push -u origin feat/B10-parametres-compte
   - gh pr create --base main --title "feat(B10): Paramètres du compte" avec le modèle de PR rempli et « Fixes #92 »
   - python3 scripts/kanban.py statut B10 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/B10-parametres-compte`
2. `gh pr create --base main --title "feat(B10): Paramètres du compte"`, avec « Fixes #92 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
