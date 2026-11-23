# Derja : le moteur LinTO (PX-08)

Whisper small se trompe sur 82,8 % des mots en derja (mesure M-01). Avec
`LINTO_DERJA=true`, le pipeline transcrit la derja avec
[`linagora/linto-asr-ar-tn-0.1`](https://huggingface.co/linagora/linto-asr-ar-tn-0.1),
un modèle Kaldi adapté au tunisien, lu avec Vosk. **Désactivé par défaut : rien ne change.**

## Ce qui change quand il est activé

| Langue déclarée au dépôt | Moteur |
|---|---|
| derja | **LinTO** |
| derja et arabe | **LinTO** (sinon Whisper la prenait pour de l'arabe standard) |
| derja et français, ou toute autre langue | Whisper, comme avant |

Le reste est identique : traitement local (règle 5), mots incertains signalés, transcription
« non relue » jusqu'à la validation de l'archiveur (règle 6), modèle inscrit au journal.

## Activer

```bash
docker compose build worker
docker compose run --rm worker python -m pipelines.transcription_linto --telecharger
# dans .env : LINTO_DERJA=true
docker compose up -d worker
```

Revenir en arrière : `LINTO_DERJA=false`, puis `docker compose up -d worker`. Les archives
déjà préparées ne changent pas.

Le téléchargement fait 542 Mo (1,5 Go une fois décompressé), à révision figée et empreinte
SHA-256 vérifiée. Le modèle prend environ 1,5 Go de mémoire pendant la transcription.

## Mesure sur le pipeline

Mesure du 2026-11-22, 10,2 min d'audio de référence.
Machine : 13th Gen Intel(R) Core(TM) i7-13620H (16 cœurs logiques), RAM 31,0 Go, aucun (calcul sur CPU), Linux 7.3.5-arch1-1.

| Modèle | WER | CER | Substitutions / suppressions / insertions | Durée de traitement | Temps de calcul par seconde d'audio |
|---|---|---|---|---|---|
| Pipeline derja (linagora/linto-asr-ar-tn-0.1) | 27,1 % | 13,8 % | 238 / 103 / 67 (sur 1507 mots) | 73 s | 0,12 s |

Même corpus que M-01 (TunSwitch test), à refaire avec
`notebooks/mesure_wer.py --corpus <dossier> --pipeline`. Whisper y fait 82,8 %.

## Limites

- **Le test avantage LinTO** : ses 40 enregistrements ont d'autres extraits dans
  l'entraînement de TunSwitch. Sur nos archives, le gain sera sans doute plus petit.
- **Il peut manquer des mots quand le son est difficile.** Essai sur un programme en derja
  de 13 minutes : 931 mots, contre 1 133 avec Whisper. Sans référence, on ne sait pas
  combien de ces mots de Whisper étaient justes. Sur 7 minutes de musique de mariage,
  LinTO n'a presque rien inventé (4 mots).
- **La traduction reste faible depuis la derja** (M-04) et la recherche en derja n'est pas
  remesurée (M-02) : ce moteur n'améliore que la transcription.
- **Pas d'accents ni de dialectes voisins** : le modèle est entraîné sur le tunisien.

## Licence et provenance

Modèle et Vosk sous Apache-2.0 : usage commercial permis. Le modèle a été entraîné par
LINAGORA sur des jeux publics (TunSwitch, TARIC, jeu LinTO), dont une partie vient de
vidéos YouTube. Aucune archive d'Eterna ne sert à l'entraîner (règle 4).
