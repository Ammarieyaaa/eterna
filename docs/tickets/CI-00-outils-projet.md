---
id: CI-00
ordre: 1
titre: Installer les outils du projet : CI/CD, tickets, maquettes, kanban
type: chore
domaine: CI/CD
labels: ci-cd
priorite: P0
branche: chore/CI-00-outils-projet
depend_de: 
taille: S
maquette: 
figma: 
issue: 36
---

# [CI-00] Installer les outils du projet : CI/CD, tickets, maquettes, kanban

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | S (2 à 4 h) | `chore/CI-00-outils-projet` |

**Dépend de** : rien  
**Débloque** : CI-01, CI-04, CD-01

## Pourquoi

Ce dossier apporte la CI/CD, les 62 tickets, les maquettes écran par écran et le script du tableau Kanban. Tant qu'il n'est pas sur main, la CI ne tourne pas et personne ne peut prendre de ticket. C'est le tout premier ticket.

## Ce qu'il faut faire

1. Vérifier que ces fichiers sont à la racine du dépôt : `CLAUDE.md`, `.claude/commands/`, `.github/` (workflows, modèle de PR, modèle d'issue), `docker-compose.prod.yml`, `infra/caddy/Caddyfile`, `docs/maquettes.md`, `docs/maquettes/*.jpg` (34 écrans), `docs/tickets/`, `scripts/kanban.py`.
2. Compléter `.gitignore` avec les extensions audio et vidéo manquantes : `*.m4a`, `*.aac`, `*.ogg`, `*.opus`, `*.flac`, `*.webm`, `*.avi`, `*.m4v`. Les notes vocales des entretiens (WhatsApp, Drive) ne doivent jamais entrer dans le dépôt.
3. Lancer `python3 scripts/kanban.py verifier` : 0 erreur.
4. Si les tickets ont déjà été créés sur GitHub (`/creer-tickets`), vérifier que chaque fichier de `docs/tickets/` a son numéro (`issue: N`) : ils partent dans ce commit.
5. Commit, push, PR. La CI se lance pour la première fois : le job « Garde-fous » doit être vert. Les jobs API et Interface passent sur le squelette actuel ; s'ils échouent, noter l'erreur dans la PR, c'est l'objet de CI-01.

## Fichiers

- `CLAUDE.md` : contexte du projet pour Claude Code (remplace l'ancien s'il existe)
- `.github/workflows/ci.yml` : intégration continue : garde-fous, API, worker, interface, images Docker
- `.github/workflows/cd.yml` : déploiement continu sur la VM de démo
- `.github/workflows/kanban.yml` : cartes du tableau déplacées automatiquement
- `.claude/commands/ticket.md` : commande /ticket <ID>
- `.claude/commands/creer-tickets.md` : commande /creer-tickets
- `scripts/kanban.py` : création des issues et du tableau, déplacement des cartes
- `.gitignore` : extensions audio et vidéo ajoutées

## Critères d'acceptation

- [ ] Tous les fichiers du dossier sont sur main
- [ ] `python3 scripts/kanban.py verifier` ne signale aucune erreur
- [ ] Le job « Garde-fous » est vert sur la PR
- [ ] Aucun média, aucun `.env`, aucun fichier de plus de 2 Mo dans le dépôt
- [ ] Les numéros d'issue sont écrits dans `docs/tickets/*.md` (si les tickets existent déjà sur GitHub)

## Tests et vérifications

```bash
python3 scripts/kanban.py verifier
git ls-files | grep -Ei '\.(mp4|mov|wav|mp3|m4a|ogg|opus)$' || echo 'aucun média'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CI-00`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CI-00 d'Eterna : « Installer les outils du projet : CI/CD, tickets, maquettes, kanban » (issue #36).

1. Lis CLAUDE.md, puis docs/tickets/CI-00-outils-projet.md en entier.
2. Vérifie que ces tickets sont fermés : aucun. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c chore/CI-00-outils-projet
   python3 scripts/kanban.py statut CI-00 "En cours"
4. Fais exactement ceci :
   1) Vérifier que ces fichiers sont à la racine du dépôt : `CLAUDE.md`, `.claude/commands/`, `.github/` (workflows, modèle de PR, modèle d'issue), `docker-compose.prod.yml`, `infra/caddy/Caddyfile`, `docs/maquettes.md`, `docs/maquettes/*.jpg` (34 écrans), `docs/tickets/`, `scripts/kanban.py`.
   2) Compléter `.gitignore` avec les extensions audio et vidéo manquantes : `*.m4a`, `*.aac`, `*.ogg`, `*.opus`, `*.flac`, `*.webm`, `*.avi`, `*.m4v`. Les notes vocales des entretiens (WhatsApp, Drive) ne doivent jamais entrer dans le dépôt.
   3) Lancer `python3 scripts/kanban.py verifier` : 0 erreur.
   4) Si les tickets ont déjà été créés sur GitHub (`/creer-tickets`), vérifier que chaque fichier de `docs/tickets/` a son numéro (`issue: N`) : ils partent dans ce commit.
   5) Commit, push, PR. La CI se lance pour la première fois : le job « Garde-fous » doit être vert. Les jobs API et Interface passent sur le squelette actuel ; s'ils échouent, noter l'erreur dans la PR, c'est l'objet de CI-01.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   python3 scripts/kanban.py verifier
   git ls-files | grep -Ei '\.(mp4|mov|wav|mp3|m4a|ogg|opus)$' || echo 'aucun média'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « chore(CI-00): <résumé> (#36) »
   - git push -u origin chore/CI-00-outils-projet
   - gh pr create --base main --title "chore(CI-00): Installer les outils du projet : CI/CD, tickets, maquettes, kanban" avec le modèle de PR rempli et « Fixes #36 »
   - python3 scripts/kanban.py statut CI-00 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin chore/CI-00-outils-projet`
2. `gh pr create --base main --title "chore(CI-00): Installer les outils du projet : CI/CD, tickets, maquettes, kanban"`, avec « Fixes #36 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
