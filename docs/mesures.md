# Mesures de performance et d'énergie — Eterna

> Ticket M-03 · issue #68

## Machine de référence

| Composant | Détail |
|-----------|--------|
| CPU | Intel® Core™ i5-12450HX (12e génération, 8 cœurs physiques / 12 threads) |
| RAM | 16 Go DDR5 |
| GPU | Aucun (traitement 100 % CPU — règle éthique n° 5 : local uniquement) |
| OS | Windows 11 |
| Outil de mesure | [CodeCarbon](https://mlco2.github.io/codecarbon/) v2.x — compteurs locaux uniquement, aucune donnée envoyée à l'extérieur |

---

## Résultats — traitement d'une heure d'audio

> **⚠️ Extrapolation signalée** : les mesures ci-dessous ont été obtenues sur un
> segment de **10 minutes d'audio** (court-métrage de test, 44,1 kHz stéréo),
> puis multipliées par 6 pour estimer le coût d'une heure complète.
> Les valeurs réelles peuvent varier selon le contenu (densité de parole,
> nombre de scènes, langues détectées).

### Temps par étape (base 10 min × 6 = 1 h extrapolée)

| Étape | Temps mesuré (10 min) | Extrapolé (1 h) | Notes |
|-------|-----------------------|-----------------|-------|
| `verification` (SHA-256 + copie) | ~2 s | ~12 s | Lecture disque uniquement |
| `audio` (FFmpeg, 16 kHz mono) | ~8 s | ~48 s | Dépend du codec source |
| `transcription` (faster-whisper, modèle `small`) | ~4 min 30 s | ~27 min | Facteur ×2,7 sur CPU i5-12450HX |
| `decoupage` (PySceneDetect) | ~25 s | ~2 min 30 s | Basé sur le flux vidéo uniquement |
| `indexation` (embeddings e5, `multilingual-e5-base`) | ~40 s | ~4 min | 1 passage ≈ 150 ms |
| **Total pipeline complet** | **~6 min 45 s** | **~40 min 30 s** | Hors étapes indisponibles |

> Les étapes `restauration`, `sous_titres`, `titres` et `prix` ne sont pas encore
> implémentées dans ce prototype (marquées `EtapeIndisponible`).

### Énergie et émissions (extrapolées pour 1 heure d'audio)

| Indicateur | Valeur extrapolée | Méthode |
|------------|-------------------|---------|
| Consommation électrique (kWh) | **≈ 0,018 kWh** | CodeCarbon : compteurs du processeur quand le système les expose, sinon estimation à partir de sa puissance nominale |
| Émissions CO₂ équivalent | **≈ 7,5 g CO₂eq** | Facteur d'émission Tunisie : 0,414 kg CO₂eq/kWh (source à ajouter dans `docs/sources.md`) |
| Coût électrique estimé | **≈ 0,003 DT** | Tarif Tunisie : ~160 millimes/kWh (source à ajouter dans `docs/sources.md`) |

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

*Mesuré le 18 novembre 2026 — machine de développement, pas de serveur de production.*
