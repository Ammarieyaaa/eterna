---
id: P-10
ordre: 35
titre: Pipeline · Téléchargement de la vidéo en haute qualité
type: feat
domaine: API
labels: prototype, back, ia
priorite: P1
branche: feat/P-10-telechargement-hd
depend_de: P-09
taille: M
maquette: 
figma: 
issue: 70
---

# [P-10] Pipeline · Téléchargement de la vidéo en haute qualité

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | API | M (½ à 1 jour) | `feat/P-10-telechargement-hd` |

**Dépend de** : P-09 (Pipeline · Licences, paiement simulé et partage 70/30)  
**Débloque** : B7

## Pourquoi

Le créateur paie pour la vidéo en haute qualité, avec ou sans sous-titres. Le fichier est produit à partir de l'original, sans jamais le modifier, et seulement pour une licence valide.

## Ce qu'il faut faire

1. `GET /licences/{id}/telechargement/options` : qualités (originale, HD 1080p, web 720p, avec la taille estimée), sous-titres (incrustés, fichier .srt, sans) et leur langue, durée (séquence exacte ou avec 5 s de marge), version restaurée seulement si l'archiveur l'a autorisée.
2. `POST /licences/{id}/telechargement` : tâche worker qui découpe la séquence depuis l'original (ffmpeg `-ss`/`-to`, ré-encodage seulement si incrustation), écrit le fichier dans `derives/`, renvoie un lien signé de 5 minutes.
3. Licence payée ou acceptée, non expirée et non suspendue ; sinon 403 avec la raison.
4. Chaque téléchargement est inscrit au journal.

## Fichiers

- `backend/app/api/licences.py` : routes de téléchargement
- `worker/pipelines/export.py` : production du fichier
- `backend/tests/test_telechargement.py` : tests

## Règles éthiques concernées

- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.

## Critères d'acceptation

- [ ] Licence non payée, expirée ou suspendue → 403
- [ ] Le lien expire après 5 minutes
- [ ] L'empreinte de l'original ne change pas
- [ ] Le fichier .srt est valide

## Tests et vérifications

- `test_telechargement.py` : droits, lien signé, original intact

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-10`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-10 d'Eterna : « Téléchargement de la vidéo en haute qualité » (issue #70).

1. Lis CLAUDE.md, puis docs/tickets/P-10-telechargement-hd.md en entier.
2. Vérifie que ces tickets sont fermés : P-09. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-10-telechargement-hd
   python3 scripts/kanban.py statut P-10 "En cours"
4. Fais exactement ceci :
   1) `GET /licences/{id}/telechargement/options` : qualités (originale, HD 1080p, web 720p, avec la taille estimée), sous-titres (incrustés, fichier .srt, sans) et leur langue, durée (séquence exacte ou avec 5 s de marge), version restaurée seulement si l'archiveur l'a autorisée.
   2) `POST /licences/{id}/telechargement` : tâche worker qui découpe la séquence depuis l'original (ffmpeg `-ss`/`-to`, ré-encodage seulement si incrustation), écrit le fichier dans `derives/`, renvoie un lien signé de 5 minutes.
   3) Licence payée ou acceptée, non expirée et non suspendue ; sinon 403 avec la raison.
   4) Chaque téléchargement est inscrit au journal.
5. Contraintes : règles éthiques 2, 10 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-10): <résumé> (#70) »
   - git push -u origin feat/P-10-telechargement-hd
   - gh pr create --base main --title "feat(P-10): Téléchargement de la vidéo en haute qualité" avec le modèle de PR rempli et « Fixes #70 »
   - python3 scripts/kanban.py statut P-10 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-10-telechargement-hd`
2. `gh pr create --base main --title "feat(P-10): Téléchargement de la vidéo en haute qualité"`, avec « Fixes #70 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
