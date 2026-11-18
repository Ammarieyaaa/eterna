# Mesures de performance et d'énergie — Eterna

---

## M-01 — WER de la transcription en derja

> Ticket M-01 · issue #66  
> Script : `notebooks/mesure_wer.py`  
> Référence : transcription manuelle de 5 minutes de derja, relue par deux personnes.  
> Les audios et la transcription de référence **restent hors du dépôt** (règle éthique n° 5).

### Résultats

| Modèle | WER | Durée de traitement | Machine |
|--------|-----|---------------------|---------|
| `faster-whisper` (modèle : à préciser selon `WHISPER_MODELE`) | à mesurer | à mesurer | à renseigner lors de la mesure |
| `linagora/linto-asr-ar-tn-0.1` (LinTO tunisien, arXiv 2504.02604) | à mesurer | à mesurer | à renseigner lors de la mesure |

### Date et conditions

| Champ | Valeur |
|-------|--------|
| Date de la mesure | à renseigner lors de la mesure |
| Durée du corpus de test | 5 minutes de derja |
| Nombre de relecteurs de la référence | 2 |
| Machine | à renseigner lors de la mesure (CPU, RAM, OS) |
| GPU | aucun — traitement local sur CPU (règle éthique n° 5) |

### Méthode

1. **Corpus** : 5 minutes de derja extraites d'enregistrements faits avec accord.  
2. **Référence** : transcription manuelle, relue par deux personnes.  
3. **Normalisation avant WER** : minuscules, suppression de la ponctuation et des chiffres (latins et arabes étendus), suppression des diacritiques arabes (tashkeel), réduction des espaces multiples.  
4. **Calcul** : bibliothèque [jiwer](https://github.com/jitsi/jiwer), `jiwer.wer(référence_normalisée, hypothèse_normalisée)`.  
5. **Les deux modèles sont évalués sur la même référence**, dans le même ordre de normalisation.

### Limites

- Le corpus de test est court (5 minutes) : les chiffres ne sont pas généralisables à d'autres accents ou contextes.
- Le modèle LinTO est affiné sur le dialecte tunisien ; faster-whisper est un modèle généraliste.
- Les résultats dépendent de la qualité de l'enregistrement audio.
- La durée de traitement est indicative : elle varie selon la machine et la charge système.

---

> Ticket M-03 · issue #68

## Machine de référence

| Composant | Détail |
|-----------|--------|
| CPU | à renseigner lors de la mesure |
| RAM | à renseigner lors de la mesure |
| GPU | aucun : traitement sur CPU, en local (règle éthique n° 5) |
| OS | à renseigner lors de la mesure |
| Outil de mesure | [CodeCarbon](https://mlco2.github.io/codecarbon/), mode hors ligne : aucune donnée envoyée à l'extérieur |

---

## Résultats — traitement d'une heure d'audio

> **À mesurer.** Aucune mesure n'a encore été faite : les chiffres seront écrits ici
> à partir du rapport `emissions.csv` de CodeCarbon et des logs `eterna.mesure` du worker.
> Si la mesure porte sur 10 minutes d'audio, le résultat pour une heure sera
> **signalé comme une extrapolation** (× 6).

### Temps par étape

| Étape | Temps mesuré | Pour 1 h d'audio | Notes |
|-------|--------------|------------------|-------|
| `verification` (SHA-256 + copie) | à mesurer | à mesurer | |
| `audio` (FFmpeg, 16 kHz mono) | à mesurer | à mesurer | |
| `transcription` (faster-whisper) | à mesurer | à mesurer | préciser le modèle utilisé |
| `decoupage` (PySceneDetect) | à mesurer | à mesurer | |
| `indexation` (embeddings e5, `multilingual-e5-base`) | à mesurer | à mesurer | |
| **Total** | **à mesurer** | **à mesurer** | |

> Les étapes `restauration`, `sous_titres`, `titres` et `prix` ne sont pas encore
> implémentées dans ce prototype (marquées `EtapeIndisponible`).

### Énergie et émissions

| Indicateur | Valeur | Méthode |
|------------|--------|---------|
| Consommation électrique (kWh) | à mesurer | CodeCarbon : compteurs du processeur quand le système les expose, sinon estimation à partir de sa puissance nominale |
| Émissions CO₂ équivalent | à mesurer | calculées par CodeCarbon pour la Tunisie (`country_iso_code="TUN"`) |
| Coût électrique | à mesurer | tarif à sourcer dans `docs/sources.md` avant de l'écrire |

> Tout le traitement reste sur la machine (règle éthique n° 5) : aucune archive n'est
> envoyée à une API d'IA en ligne. Comparaison avec une API en ligne : à mesurer.

---

## Méthode de mesure (CodeCarbon)

```python
# worker/taches.py — point d'entrée RQ
from codecarbon import OfflineEmissionsTracker

# Mode hors ligne : le pays est donné, CodeCarbon n'interroge aucun service en ligne.
tracker = OfflineEmissionsTracker(
    project_name="eterna",
    country_iso_code=os.environ.get("CODECARBON_PAYS", "TUN"),
    output_dir=os.environ.get("CODECARBON_OUTPUT_DIR", "."),
    log_level="error",
    save_to_file=True,
)
tracker.start()
# ... appel à executer() ...
emissions = tracker.stop()   # kg CO₂eq
kwh = tracker.final_emissions_data.energy_consumed
```

Le temps de chaque étape est écrit dans les logs du worker (logger `eterna.mesure`,
une ligne JSON par étape : `{"etape": "transcription", "duree_s": …}`).

Le rapport CSV est écrit dans `CODECARBON_OUTPUT_DIR` (variable d'environnement,
**hors du dépôt**). Aucune archive, aucun secret n'est inclus dans ce rapport.

---

## Reproductibilité

Pour relancer la mesure sur votre machine :

```powershell
# Depuis la racine du dépôt
$env:CODECARBON_OUTPUT_DIR = "$env:USERPROFILE\eterna-mesures"
# Lancer le worker Docker Compose et soumettre une archive de 10 min
docker compose up -d worker
# Les résultats apparaissent dans %USERPROFILE%\eterna-mesures\emissions.csv
```

---

*Mesure à faire sur une machine de l'équipe ; noter la date et la machine avec les résultats.*
