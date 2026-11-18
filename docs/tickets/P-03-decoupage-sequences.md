---
id: P-03
ordre: 14
titre: Pipeline · Découpage en séquences et aperçus filigranés
type: feat
domaine: Pipeline IA
labels: prototype, ia
priorite: P0
branche: feat/P-03-decoupage-sequences
depend_de: P-02
taille: M
maquette: 
figma: 
issue: 49
---

# [P-03] Pipeline · Découpage en séquences et aperçus filigranés

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | M (½ à 1 jour) | `feat/P-03-decoupage-sequences` |

**Dépend de** : P-02 (Pipeline · Transcription avec timecodes (faster-whisper))  
**Débloque** : P-04, P-05, P-06, P-07, P-12

## Pourquoi

Un créateur cherche une scène de 20 à 60 secondes, pas une heure de film. Chaque coupure a une raison lisible, que l'archiveur peut contester à l'écran C5.

## Ce qu'il faut faire

1. `worker/pipelines/decoupage.py` : `decouper(segments, coupes_visuelles, duree_totale) -> list[SequenceProposee]`, fonction pure : séquences de 20 à 60 s ; couper de préférence sur une pause de plus de 1,2 s ou un changement de plan ; jamais au milieu d'une phrase ; une raison en français pour chaque coupure (« pause de 2,1 s », « changement de plan à 00:42 », « durée maximale atteinte »).
2. `detecter_plans(chemin_video)` avec PySceneDetect (`ContentDetector`), à part pour garder `decouper` testable.
3. Créer les `Sequence` (statut `brouillon`) et y rattacher les segments.
4. Pour chaque séquence, avec ffmpeg et depuis l'original sans le modifier : un aperçu 480p (≈ 1 Mb/s) avec le filigrane « Aperçu Eterna, basse qualité » (drawtext) et une vignette (image au milieu de la séquence), dans le bucket `derives`.

## Fichiers

- `worker/pipelines/decoupage.py` : découpage, aperçus, vignettes
- `worker/tests/test_decoupage.py` : tests

## Règles éthiques concernées

- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».

## Critères d'acceptation

- [x] Toutes les séquences font entre 20 et 60 s, sauf la dernière si l'archive est plus courte
- [x] Aucune coupure au milieu d'un segment de parole
- [x] Chaque coupure a une raison en français
- [x] L'aperçu porte le filigrane et ne dépasse pas 480p
- [x] L'empreinte de l'original est identique avant et après

## Tests et vérifications

- `test_decoupage.py` : bornes de durée, coupe sur la pause, pas de coupe dans une phrase, raisons présentes
- Filigrane testé sur une vidéo générée par ffmpeg (`testsrc`) dans un dossier temporaire

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-03`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-03 d'Eterna : « Découpage en séquences et aperçus filigranés » (issue #49).

1. Lis CLAUDE.md, puis docs/tickets/P-03-decoupage-sequences.md en entier.
2. Vérifie que ces tickets sont fermés : P-02. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-03-decoupage-sequences
   python3 scripts/kanban.py statut P-03 "En cours"
4. Fais exactement ceci :
   1) `worker/pipelines/decoupage.py` : `decouper(segments, coupes_visuelles, duree_totale) -> list[SequenceProposee]`, fonction pure : séquences de 20 à 60 s ; couper de préférence sur une pause de plus de 1,2 s ou un changement de plan ; jamais au milieu d'une phrase ; une raison en français pour chaque coupure (« pause de 2,1 s », « changement de plan à 00:42 », « durée maximale atteinte »).
   2) `detecter_plans(chemin_video)` avec PySceneDetect (`ContentDetector`), à part pour garder `decouper` testable.
   3) Créer les `Sequence` (statut `brouillon`) et y rattacher les segments.
   4) Pour chaque séquence, avec ffmpeg et depuis l'original sans le modifier : un aperçu 480p (≈ 1 Mb/s) avec le filigrane « Aperçu Eterna, basse qualité » (drawtext) et une vignette (image au milieu de la séquence), dans le bucket `derives`.
5. Contraintes : règles éthiques 2 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-03): <résumé> (#49) »
   - git push -u origin feat/P-03-decoupage-sequences
   - gh pr create --base main --title "feat(P-03): Découpage en séquences et aperçus filigranés" avec le modèle de PR rempli et « Fixes #49 »
   - python3 scripts/kanban.py statut P-03 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-03-decoupage-sequences`
2. `gh pr create --base main --title "feat(P-03): Découpage en séquences et aperçus filigranés"`, avec « Fixes #49 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
