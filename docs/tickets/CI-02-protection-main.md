---
id: CI-02
ordre: 4
titre: Protéger main : PR obligatoire, CI verte et relecture
type: ci
domaine: CI/CD
labels: ci-cd
priorite: P0
branche: ci/CI-02-protection-main
depend_de: CI-01
taille: S
maquette: 
figma: 
issue: 39
---

# [CI-02] Protéger main : PR obligatoire, CI verte et relecture

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | S (2 à 4 h) | `ci/CI-02-protection-main` |

**Dépend de** : CI-01 (Rendre la CI stricte : versions figées, lint, format et types)  
**Débloque** : —

> **Décision du 18 nov : fait.** Pas de « branche à jour » obligatoire (`strict: false`), images Docker construites seulement après la fusion (pas un contrôle requis des PR), branches gardées après fusion, résolution des conversations non obligatoire. Contrôles requis : Garde-fous, API, Worker IA, Interface ; une approbation d'un autre membre. Raison : l'équipe de 5 garde une CI rapide sans relancer chaque PR après chaque fusion. Les étapes 2 et 3 ci-dessous sont donc appliquées avec ces réglages. Reste à faire : `CONTRIBUTING.md`.

## Pourquoi

La veille de la demi-finale, un push direct qui casse main peut coûter la démo. On impose : toute modification passe par une PR, la CI doit être verte, un autre membre relit.

## Ce qu'il faut faire

1. Vérifier l'offre GitHub : la protection de branche d'un dépôt privé demande GitHub Pro (gratuit avec le GitHub Student Developer Pack) ou un dépôt public. `gh api user --jq .plan.name`.
2. Appliquer la protection (les noms des contrôles sont ceux des jobs de `ci.yml`) :
   ```bash
   gh api -X PUT repos/{owner}/{repo}/branches/main/protection --input - <<'EOF'
   {"required_status_checks": {"strict": true, "contexts": ["Garde-fous (secrets, médias, compose)", "API (lint et tests)", "Worker IA (lint et tests)", "Interface (lint, types, build)", "Images Docker (build)"]},
    "enforce_admins": false,
    "required_pull_request_reviews": {"required_approving_review_count": 1},
    "required_conversation_resolution": true,
    "restrictions": null, "allow_force_pushes": false, "allow_deletions": false}
   EOF
   ```
3. Régler les fusions : `gh repo edit --enable-squash-merge --enable-merge-commit=false --enable-rebase-merge=false --delete-branch-on-merge` (un commit par ticket sur main, branches supprimées après fusion).
4. Tester : un `git push origin main` direct doit être refusé.
5. Ajouter dans `CONTRIBUTING.md` (court) : une branche par ticket, PR obligatoire, un relecteur, CI verte.

## Fichiers

- `CONTRIBUTING.md` : règles de travail en 5 lignes

## Critères d'acceptation

- [x] Un push direct sur main est refusé
- [x] Une PR avec un job rouge ne peut pas être fusionnée
- [x] Une PR sans relecture ne peut pas être fusionnée
- [ ] Les branches sont supprimées après fusion (décision du 18 nov : elles sont gardées)
- [x] `CONTRIBUTING.md` explique les règles de travail

## Tests et vérifications

```bash
gh api repos/{owner}/{repo}/branches/main/protection --jq '.required_status_checks.contexts'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CI-02`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CI-02 d'Eterna : « Protéger main : PR obligatoire, CI verte et relecture » (issue #39).

1. Lis CLAUDE.md, puis docs/tickets/CI-02-protection-main.md en entier.
2. Vérifie que ces tickets sont fermés : CI-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CI-02-protection-main
   python3 scripts/kanban.py statut CI-02 "En cours"
4. Fais exactement ceci :
   1) Vérifier l'offre GitHub : la protection de branche d'un dépôt privé demande GitHub Pro (gratuit avec le GitHub Student Developer Pack) ou un dépôt public. `gh api user --jq .plan.name`.
   2) Appliquer la protection (les noms des contrôles sont ceux des jobs de `ci.yml`) :
      gh api -X PUT repos/{owner}/{repo}/branches/main/protection --input - <<'EOF'
      {"required_status_checks": {"strict": true, "contexts": ["Garde-fous (secrets, médias, compose)", "API (lint et tests)", "Worker IA (lint et tests)", "Interface (lint, types, build)", "Images Docker (build)"]},
      "enforce_admins": false,
      "required_pull_request_reviews": {"required_approving_review_count": 1},
      "required_conversation_resolution": true,
      "restrictions": null, "allow_force_pushes": false, "allow_deletions": false}
      EOF
   3) Régler les fusions : `gh repo edit --enable-squash-merge --enable-merge-commit=false --enable-rebase-merge=false --delete-branch-on-merge` (un commit par ticket sur main, branches supprimées après fusion).
   4) Tester : un `git push origin main` direct doit être refusé.
   5) Ajouter dans `CONTRIBUTING.md` (court) : une branche par ticket, PR obligatoire, un relecteur, CI verte.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   gh api repos/{owner}/{repo}/branches/main/protection --jq '.required_status_checks.contexts'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CI-02): <résumé> (#39) »
   - git push -u origin ci/CI-02-protection-main
   - gh pr create --base main --title "ci(CI-02): Protéger main : PR obligatoire, CI verte et relecture" avec le modèle de PR rempli et « Fixes #39 »
   - python3 scripts/kanban.py statut CI-02 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CI-02-protection-main`
2. `gh pr create --base main --title "ci(CI-02): Protéger main : PR obligatoire, CI verte et relecture"`, avec « Fixes #39 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
