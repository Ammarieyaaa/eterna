---
id: P-11
ordre: 36
titre: Pipeline · Demandes de retrait et signalements
type: feat
domaine: API
labels: prototype, back, éthique
priorite: P1
branche: feat/P-11-retraits-signalements
depend_de: P-08
taille: S
maquette: 
figma: 
issue: 71
---

# [P-11] Pipeline · Demandes de retrait et signalements

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | API | S (2 à 4 h) | `feat/P-11-retraits-signalements` |

**Dépend de** : P-08 (Pipeline · Recherche par le sens avec « pourquoi ce résultat »)  
**Débloque** : P-13, B11

## Pourquoi

Une personne filmée doit pouvoir demander le retrait d'une vidéo, même sans compte. La séquence est bloquée tout de suite, avant toute vérification : le doute profite à la personne filmée.

## Ce qu'il faut faire

1. `POST /sequences/{id}/retrait` (public) : qui (personne filmée, proche, mandataire), moment où la personne apparaît, message, pièce d'identité (gardée seulement pour la vérification, supprimée après la décision), case « je certifie ». Effet immédiat : séquence `bloquee` (motif « demande de retrait »), retirée de la recherche, licences en cours suspendues, archiveur prévenu, journal.
2. `POST /sequences/{id}/signalement` : erreur de sous-titres, usage non autorisé, autre.
3. Limitation du débit : 5 demandes par heure et par IP.

## Fichiers

- `backend/app/api/signalements.py` : routes
- `backend/tests/test_retrait.py` : tests

## Règles éthiques concernées

- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Après une demande, la séquence disparaît de la recherche et de sa fiche
- [ ] Les licences en cours sont suspendues
- [ ] La pièce d'identité est supprimée après la décision
- [ ] Tout est inscrit au journal

## Tests et vérifications

- `test_retrait.py` : blocage immédiat, invisibilité, suspension, suppression de la pièce

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-11`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-11 d'Eterna : « Demandes de retrait et signalements » (issue #71).

1. Lis CLAUDE.md, puis docs/tickets/P-11-retraits-signalements.md en entier.
2. Vérifie que ces tickets sont fermés : P-08. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-11-retraits-signalements
   python3 scripts/kanban.py statut P-11 "En cours"
4. Fais exactement ceci :
   1) `POST /sequences/{id}/retrait` (public) : qui (personne filmée, proche, mandataire), moment où la personne apparaît, message, pièce d'identité (gardée seulement pour la vérification, supprimée après la décision), case « je certifie ». Effet immédiat : séquence `bloquee` (motif « demande de retrait »), retirée de la recherche, licences en cours suspendues, archiveur prévenu, journal.
   2) `POST /sequences/{id}/signalement` : erreur de sous-titres, usage non autorisé, autre.
   3) Limitation du débit : 5 demandes par heure et par IP.
5. Contraintes : règles éthiques 10, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-11): <résumé> (#71) »
   - git push -u origin feat/P-11-retraits-signalements
   - gh pr create --base main --title "feat(P-11): Demandes de retrait et signalements" avec le modèle de PR rempli et « Fixes #71 »
   - python3 scripts/kanban.py statut P-11 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-11-retraits-signalements`
2. `gh pr create --base main --title "feat(P-11): Demandes de retrait et signalements"`, avec « Fixes #71 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
