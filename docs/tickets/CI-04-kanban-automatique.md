---
id: CI-04
ordre: 3
titre: Automatiser le kanban : les cartes bougent toutes seules
type: ci
domaine: CI/CD
labels: ci-cd
priorite: P0
branche: ci/CI-04-kanban-automatique
depend_de: CI-00
taille: S
maquette: 
figma: 
issue: 38
---

# [CI-04] Automatiser le kanban : les cartes bougent toutes seules

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | S (2 à 4 h) | `ci/CI-04-kanban-automatique` |

**Dépend de** : CI-00 (Installer les outils du projet : CI/CD, tickets, maquettes, kanban)  
**Débloque** : —

## Pourquoi

Avec 5 personnes et 3 jours, le tableau doit refléter la réalité sans effort : une branche créée met la carte « En cours », une PR la met « En revue », une fusion la met « Fait ». Le workflow `kanban.yml` est déjà écrit ; il lui manque un jeton et deux réglages.

## Ce qu'il faut faire

1. Créer un jeton classique dédié (c'est Eya, propriétaire du projet, qui le crée) : https://github.com/settings/tokens/new?scopes=repo,project&description=Eterna%20kanban — expiration 30 jours. Ne jamais l'écrire dans un fichier.
2. L'enregistrer comme secret du dépôt : `gh secret set PROJECT_TOKEN` (coller le jeton quand gh le demande).
3. Vérifier la variable posée par le script : `gh variable list` doit montrer `PROJET_URL`. Sinon : `gh variable set PROJET_URL --body <lien du projet>`.
4. Dans le projet (menu « … » → Workflows) : activer « Item closed » → Fait et « Pull request merged » → Fait ; désactiver « Item added to project » (le script choisit lui-même la colonne).
5. Créer la vue **Board** groupée par Status, et une vue filtrée `priorité:P0` nommée « Demi-finale ».
6. Tester : créer la branche de ce ticket et la pousser → la carte CI-04 passe « En cours » ; ouvrir une PR → « En revue ». Regarder l'onglet Actions si rien ne bouge.

## Fichiers

- `.github/workflows/kanban.yml` : déjà écrit, à vérifier seulement
- `scripts/kanban.py` : commandes `statut` et `id-depuis-branche`

## Critères d'acceptation

- [ ] Le secret PROJECT_TOKEN et la variable PROJET_URL existent
- [ ] Pousser une branche `<type>/<ID>-…` met la carte du ticket « En cours »
- [ ] Ouvrir une PR la met « En revue »
- [ ] Fusionner la PR la met « Fait » et ferme l'issue
- [ ] Une branche sans ID de ticket ne provoque aucune erreur

## Tests et vérifications

```bash
python3 scripts/kanban.py id-depuis-branche feat/B2-resultats   # doit afficher B2
gh run list --workflow kanban.yml --limit 5
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CI-04`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CI-04 d'Eterna : « Automatiser le kanban : les cartes bougent toutes seules » (issue #38).

1. Lis CLAUDE.md, puis docs/tickets/CI-04-kanban-automatique.md en entier.
2. Vérifie que ces tickets sont fermés : CI-00. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CI-04-kanban-automatique
   python3 scripts/kanban.py statut CI-04 "En cours"
4. Fais exactement ceci :
   1) Créer un jeton classique dédié (c'est Eya, propriétaire du projet, qui le crée) : https://github.com/settings/tokens/new?scopes=repo,project&description=Eterna%20kanban — expiration 30 jours. Ne jamais l'écrire dans un fichier.
   2) L'enregistrer comme secret du dépôt : `gh secret set PROJECT_TOKEN` (coller le jeton quand gh le demande).
   3) Vérifier la variable posée par le script : `gh variable list` doit montrer `PROJET_URL`. Sinon : `gh variable set PROJET_URL --body <lien du projet>`.
   4) Dans le projet (menu « … » → Workflows) : activer « Item closed » → Fait et « Pull request merged » → Fait ; désactiver « Item added to project » (le script choisit lui-même la colonne).
   5) Créer la vue **Board** groupée par Status, et une vue filtrée `priorité:P0` nommée « Demi-finale ».
   6) Tester : créer la branche de ce ticket et la pousser → la carte CI-04 passe « En cours » ; ouvrir une PR → « En revue ». Regarder l'onglet Actions si rien ne bouge.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   python3 scripts/kanban.py id-depuis-branche feat/B2-resultats   # doit afficher B2
   gh run list --workflow kanban.yml --limit 5
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CI-04): <résumé> (#38) »
   - git push -u origin ci/CI-04-kanban-automatique
   - gh pr create --base main --title "ci(CI-04): Automatiser le kanban : les cartes bougent toutes seules" avec le modèle de PR rempli et « Fixes #38 »
   - python3 scripts/kanban.py statut CI-04 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CI-04-kanban-automatique`
2. `gh pr create --base main --title "ci(CI-04): Automatiser le kanban : les cartes bougent toutes seules"`, avec « Fixes #38 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
