---
description: Crée les issues GitHub et le tableau Kanban (GitHub Projects) à partir de docs/tickets/
allowed-tools: Bash(gh auth status:*), Bash(gh variable list:*), Bash(python3 scripts/kanban.py:*), Read
---

Tu crées les tickets d'Eterna sur GitHub. Suis ces étapes dans l'ordre, sans en sauter.

1. Vérifie la connexion : `gh auth status`. Il faut les droits `repo` et `project`.
   S'il manque `project`, arrête-toi et demande à l'utilisateur de lancer lui-même `gh auth refresh -s project`.
2. Vérifie les fichiers : `python3 scripts/kanban.py verifier`. S'il y a une erreur, montre-la et arrête-toi.
3. Montre le plan : `python3 scripts/kanban.py creer --dry-run`.
   Résume-le en quelques lignes (nombre de tickets par priorité, les 5 premiers à prendre), puis
   **attends un accord explicite** (« oui », « vas-y ») avant de créer quoi que ce soit.
4. Crée tout : `python3 scripts/kanban.py creer`. Cela prend 5 à 10 minutes parce que le script
   fait une pause entre deux écritures pour respecter les limites de GitHub. S'il s'arrête, relance-le :
   il reprend là où il en était sans créer de doublon.
5. Vérifie que la variable du projet existe : `gh variable list` doit montrer `PROJET_URL`.
6. Termine en donnant à l'utilisateur :
   - le lien du tableau ;
   - les 3 réglages à faire à la main dans le projet (l'API de GitHub ne les permet pas) :
     a. vue **Board** groupée par **Status** ;
     b. menu « … » → **Workflows** : activer « Item closed » et « Pull request merged » vers **Fait** ;
     c. le secret `PROJECT_TOKEN` pour que les cartes bougent toutes seules (ticket CI-04) ;
   - le rappel : les numéros d'issue ont été écrits dans `docs/tickets/*.md`, ils partent dans la PR du ticket CI-00.

Ne crée jamais de ticket qui n'a pas son fichier dans `docs/tickets/`.
