---
description: Travailler sur un ticket du tableau, de la branche à la PR (ex. /ticket B2)
argument-hint: <ID du ticket, par exemple B2, CI-01 ou P-03>
---

Ticket demandé : **$ARGUMENTS**

1. **Lire.** Ouvre `docs/tickets/$ARGUMENTS-*.md` et lis-le en entier, puis relis `CLAUDE.md`.
   Si le ticket a une maquette (`docs/maquettes/<ID>.jpg`), regarde-la : c'est la référence visuelle.
   N'ouvre Figma que si un détail manque, une seule fois, avec le node indiqué.
2. **Dépendances.** Pour chaque ticket de « Dépend de », vérifie qu'il est fermé :
   `gh issue list --state closed --search "[<ID>] in:title"`.
   S'il en manque un, dis lequel et arrête-toi : ne commence pas un ticket bloqué.
3. **Branche.** Utilise exactement le nom de branche du ticket :
   `git switch main && git pull --ff-only && git switch -c <branche>` (ou `git switch <branche>` si elle existe).
4. **Kanban.** `python3 scripts/kanban.py statut $ARGUMENTS "En cours"`.
5. **Travail.** Suis la section « Prompt pour Claude Code » du ticket, point par point.
   Reste dans le périmètre : si un autre fichier doit changer, dis-le et explique pourquoi dans la PR.
   Les règles éthiques de CLAUDE.md passent avant tout le reste.
6. **Vérifier.** Lance toutes les commandes de la section « Tests et vérifications ». Corrige jusqu'à ce que tout passe.
   Coche dans le fichier du ticket les critères d'acceptation qui sont remplis.
7. **Commits.** Format : `<type>(<ID>): <résumé court> (#<numéro de l'issue>)`. Un commit par étape logique.
8. **PR.**
   - `git push -u origin <branche>`
   - `gh pr create --base main --title "<type>(<ID>): <titre du ticket>" --body-file <fichier>` avec le modèle
     `.github/pull_request_template.md` rempli : « Fixes #<numéro> », ce qui change, comment vérifier, captures si c'est un écran.
   - `python3 scripts/kanban.py statut $ARGUMENTS "En revue"`
   - En cas de conflit avec main : `git pull origin main` sur la branche (ou bouton « Update branch » de la PR), résoudre, relancer les vérifications, repousser.
9. **Ne fusionne pas toi-même.** Donne le lien de la PR et dis qui doit relire (un autre membre de l'équipe).

Si `$ARGUMENTS` est vide, lance `python3 scripts/kanban.py prets` et propose les 3 premiers tickets P0 prêts.
