---
id: A3
ordre: 40
titre: Conditions d'utilisation
type: feat
domaine: Interface
labels: prototype, front
priorite: P1
branche: feat/A3-conditions
depend_de: S-03
taille: S
maquette: docs/maquettes/A3.jpg
figma: 39:1636
issue: 75
---

# [A3] Conditions d'utilisation

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Interface | S (2 à 4 h) | `feat/A3-conditions` |

**Dépend de** : S-03 (Socle de l'interface : design system, en-têtes, pied de page, mises en page)  
**Débloque** : —

**Maquette** : `docs/maquettes/A3.jpg` · [Figma, node 39:1636](https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-?node-id=39-1636) · **Adresse** : `/conditions`

## Pourquoi

Chaque partie (créateurs, archiveurs) lit les conditions qui la concernent, dont la commission de 30 % et la licence éducation.

## Ce qu'il faut faire

1. Créer la page `frontend/src/app/(compte)/conditions/page.tsx` (mise en page : (compte) : logo et bouton « Se connecter »). Reproduire `docs/maquettes/A3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
2. Afficher :
   - Titre, « Mise à jour le 17 novembre 2026 »
   - 3 onglets : Pour les créateurs (7 articles, dont la licence éducation), Pour les archiveurs (6 articles, dont la commission de 30 %), Confidentialité (4 articles)
   - Textes repris de la maquette, rangés dans `frontend/src/contenu/conditions.ts`
3. Interactions :
   - L'onglet suit `?onglet=` (liens depuis A2, le pied de page et B4)
4. États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
5. Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.

## Fichiers

- `frontend/src/app/(compte)/conditions/page.tsx` : la page
- `frontend/src/components/…` : composants propres à l'écran, s'il y en a
- `frontend/src/app/(compte)/conditions/page.test.tsx` : tests

## Règles éthiques concernées

- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [ ] Fidèle à `docs/maquettes/A3.jpg` (textes, ordre, couleurs, polices)
- [ ] Les 3 onglets et tous les articles de la maquette sont présents
- [ ] Un commentaire en tête du fichier de contenu rappelle : textes d'exemple, à faire relire par un juriste avant un vrai lancement
- [ ] États chargement, vide et erreur prévus
- [ ] Utilisable au clavier, focus visible, contrastes AA
- [ ] Lisible à 1440 px et à 1024 px
- [ ] Capture d'écran dans la PR, à côté de la maquette

## Tests et vérifications

- Le paramètre `onglet` ouvre le bon onglet

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
docker compose up -d   # puis ouvrir http://localhost:3000/conditions
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket A3`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket A3 d'Eterna : « Conditions d'utilisation » (issue #75).

1. Lis CLAUDE.md, puis docs/tickets/A3-conditions.md en entier.
2. Regarde la maquette docs/maquettes/A3.jpg : c'est la référence (textes, ordre des blocs, couleurs, polices). N'ouvre Figma que si un détail manque (node 39:1636), une seule fois.
3. Vérifie que ces tickets sont fermés : S-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
4. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/A3-conditions
   python3 scripts/kanban.py statut A3 "En cours"
5. Fais exactement ceci :
   1) Créer la page `frontend/src/app/(compte)/conditions/page.tsx` (mise en page : (compte) : logo et bouton « Se connecter »). Reproduire `docs/maquettes/A3.jpg` : textes, ordre des blocs, couleurs, polices, espacements.
   2) Afficher :
      - Titre, « Mise à jour le 17 novembre 2026 »
      - 3 onglets : Pour les créateurs (7 articles, dont la licence éducation), Pour les archiveurs (6 articles, dont la commission de 30 %), Confidentialité (4 articles)
      - Textes repris de la maquette, rangés dans `frontend/src/contenu/conditions.ts`
   3) Interactions :
      - L'onglet suit `?onglet=` (liens depuis A2, le pied de page et B4)
   4) États : chargement (blocs gris), vide (phrase utile), erreur (message en français et « Réessayer »).
   5) Les vignettes de la maquette sont des images générées par IA : ne pas les copier dans le dépôt ; l'écran affiche les vignettes renvoyées par l'API.
6. Contraintes : règles éthiques 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
7. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   docker compose up -d   # puis ouvrir http://localhost:3000/conditions
   Coche dans le fichier du ticket les critères d'acceptation remplis.
8. Livre :
   - commits « feat(A3): <résumé> (#75) »
   - git push -u origin feat/A3-conditions
   - gh pr create --base main --title "feat(A3): Conditions d'utilisation" avec le modèle de PR rempli et « Fixes #75 »
   - python3 scripts/kanban.py statut A3 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/A3-conditions`
2. `gh pr create --base main --title "feat(A3): Conditions d'utilisation"`, avec « Fixes #75 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
