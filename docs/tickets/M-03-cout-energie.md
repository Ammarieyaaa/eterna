---
id: M-03
ordre: 33
titre: Mesure 3 : coût d'une heure d'audio (temps et kWh)
type: mesure
domaine: Mesures
labels: prototype, business
priorite: P0
branche: mesure/M-03-cout-energie
depend_de: P-06
taille: S
maquette: 
figma: 
issue: 68
---

# [M-03] Mesure 3 : coût d'une heure d'audio (temps et kWh)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Mesures | S (2 à 4 h) | `mesure/M-03-cout-energie` |

**Dépend de** : P-06 (Pipeline · Indexation : embeddings multilingues dans pgvector)  
**Débloque** : —

## Pourquoi

Le traitement local a un coût. Le mesurer (temps et énergie avec CodeCarbon) répond à la question du jury sur la viabilité et l'impact environnemental.

## Ce qu'il faut faire

1. Envelopper `preparer_archive` avec CodeCarbon (`EmissionsTracker`, `project_name="eterna"`, fichier de sortie hors du dépôt).
2. Mesurer une heure d'audio (ou 10 minutes extrapolées, en l'écrivant clairement) : temps par étape, kWh, machine (CPU, RAM).
3. Résultats dans `docs/mesures.md`.

## Fichiers

- `worker/taches.py` : mesure CodeCarbon
- `docs/mesures.md` : résultats

## Critères d'acceptation

- [ ] Temps par étape et kWh publiés avec la machine utilisée
- [ ] Une extrapolation est signalée comme telle

## Tests et vérifications

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket M-03`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket M-03 d'Eterna : « Mesure 3 : coût d'une heure d'audio (temps et kWh) » (issue #68).

1. Lis CLAUDE.md, puis docs/tickets/M-03-cout-energie.md en entier.
2. Vérifie que ces tickets sont fermés : P-06. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c mesure/M-03-cout-energie
   python3 scripts/kanban.py statut M-03 "En cours"
4. Fais exactement ceci :
   1) Envelopper `preparer_archive` avec CodeCarbon (`EmissionsTracker`, `project_name="eterna"`, fichier de sortie hors du dépôt).
   2) Mesurer une heure d'audio (ou 10 minutes extrapolées, en l'écrivant clairement) : temps par étape, kWh, machine (CPU, RAM).
   3) Résultats dans `docs/mesures.md`.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « mesure(M-03): <résumé> (#68) »
   - git push -u origin mesure/M-03-cout-energie
   - gh pr create --base main --title "mesure(M-03): Mesure 3 : coût d'une heure d'audio (temps et kWh)" avec le modèle de PR rempli et « Fixes #68 »
   - python3 scripts/kanban.py statut M-03 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin mesure/M-03-cout-energie`
2. `gh pr create --base main --title "mesure(M-03): Mesure 3 : coût d'une heure d'audio (temps et kWh)"`, avec « Fixes #68 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
