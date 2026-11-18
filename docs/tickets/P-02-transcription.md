---
id: P-02
ordre: 13
titre: Pipeline · Transcription avec timecodes (faster-whisper)
type: feat
domaine: Pipeline IA
labels: prototype, ia, langues
priorite: P0
branche: feat/P-02-transcription
depend_de: P-01
taille: M
maquette: 
figma: 
issue: 48
---

# [P-02] Pipeline · Transcription avec timecodes (faster-whisper)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | M (½ à 1 jour) | `feat/P-02-transcription` |

**Dépend de** : P-01 (Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur)  
**Débloque** : P-03, M-01

## Pourquoi

La transcription rend une vidéo cherchable par ses paroles. Elle reste « non relue » tant que l'archiveur ne l'a pas validée, et elle tourne en local : aucune archive n'est envoyée à un service externe.

## Ce qu'il faut faire

1. `worker/pipelines/transcription.py` : `transcrire(chemin_audio, langue=None) -> list[SegmentTranscrit]` avec faster-whisper (modèle `WHISPER_MODELE`, `device="cpu"`, `compute_type="int8"`), `vad_filter=True`, `word_timestamps=True`, langue détectée si non précisée.
2. Pour chaque segment : début, fin, texte, langue, confiance (`exp(avg_logprob)`), mots incertains (probabilité < 0,5) avec leur position dans le texte.
3. Écrire les segments en base, rattachés à l'archive en attendant le découpage ; marqués « non relue ».
4. Charger le modèle une seule fois par processus.
5. Prévoir `WHISPER_MODELE_DERJA` (modèle alternatif pour la derja) : la comparaison chiffrée est faite dans M-01.

## Fichiers

- `worker/pipelines/transcription.py` : transcription
- `worker/tests/test_transcription.py` : tests avec modèle simulé

## Règles éthiques concernées

- **Règle 3.** Aucune voix clonée sans l'accord de la personne ; sous-titres par défaut.
- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.

## Critères d'acceptation

- [ ] Les segments ont des timecodes croissants et sans chevauchement
- [ ] La confiance et les mots incertains sont enregistrés
- [ ] Aucun appel réseau pendant la transcription (le modèle est déjà téléchargé dans l'image ou le volume)
- [ ] Toute transcription est marquée « non relue »

## Tests et vérifications

- `test_transcription.py` : faster-whisper simulé ; conversion de la confiance, mots incertains, timecodes
- Test réel optionnel marqué `lent` (exclu de la CI)

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-02`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-02 d'Eterna : « Transcription avec timecodes (faster-whisper) » (issue #48).

1. Lis CLAUDE.md, puis docs/tickets/P-02-transcription.md en entier.
2. Vérifie que ces tickets sont fermés : P-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-02-transcription
   python3 scripts/kanban.py statut P-02 "En cours"
4. Fais exactement ceci :
   1) `worker/pipelines/transcription.py` : `transcrire(chemin_audio, langue=None) -> list[SegmentTranscrit]` avec faster-whisper (modèle `WHISPER_MODELE`, `device="cpu"`, `compute_type="int8"`), `vad_filter=True`, `word_timestamps=True`, langue détectée si non précisée.
   2) Pour chaque segment : début, fin, texte, langue, confiance (`exp(avg_logprob)`), mots incertains (probabilité < 0,5) avec leur position dans le texte.
   3) Écrire les segments en base, rattachés à l'archive en attendant le découpage ; marqués « non relue ».
   4) Charger le modèle une seule fois par processus.
   5) Prévoir `WHISPER_MODELE_DERJA` (modèle alternatif pour la derja) : la comparaison chiffrée est faite dans M-01.
5. Contraintes : règles éthiques 3, 5, 6 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-02): <résumé> (#48) »
   - git push -u origin feat/P-02-transcription
   - gh pr create --base main --title "feat(P-02): Transcription avec timecodes (faster-whisper)" avec le modèle de PR rempli et « Fixes #48 »
   - python3 scripts/kanban.py statut P-02 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-02-transcription`
2. `gh pr create --base main --title "feat(P-02): Transcription avec timecodes (faster-whisper)"`, avec « Fixes #48 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
