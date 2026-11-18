# Travailler sur Eterna

Règles de l'équipe TV5. Le contexte complet est dans `CLAUDE.md`, les tickets dans `docs/tickets/` et sur le tableau « Eterna ».

1. **Une branche par ticket**, depuis `main` à jour, nommée avec l'ID du ticket :
   `git switch main && git pull && git switch -c feat/B4-licence`
2. **Jamais de push direct sur `main`** : tout passe par une pull request, avec `Fixes #<numéro>` dans la description.
3. **Une PR se fusionne** quand la CI est verte et qu'un autre membre l'a approuvée. On ne fusionne pas sa propre PR. Fusion en squash : un commit par ticket.
4. **En cas de conflit**, l'auteur le résout sur sa branche : bouton « Update branch », ou `git pull origin main`, puis repousser.
5. **Après la fusion**, on ne code plus sur la même branche : le ticket suivant repart de `main` à jour. Les branches sont gardées.

Le tableau se met à jour tout seul : branche créée → « En cours », PR ouverte → « En revue », PR fusionnée → « Fait ».

Jamais dans le dépôt : secrets (`.env`), vidéos, audios, modèles, enregistrements des intervenants. La CI le vérifie.
