# Mesures de performance et d'énergie — Eterna

> Ticket M-03 · issue #68

---

## Mesure M-02 — Qualité de la recherche (top 3 / rang moyen)

> Ticket M-02 · issue #67

### Protocole

- **Date de la mesure** : à mesurer (serveur local non actif au moment de la rédaction)
- **Données utilisées** : jeu de données de démonstration chargé dans la base locale (`seed.py`)
- **Modèle d'embeddings** : `multilingual-e5-base` (pipeline P-08, local)
- **Nombre de requêtes** : 20 (texte uniquement, aucun média) — voir [`docs/mesures/requetes.json`](mesures/requetes.json)
- **Critère top 3** : la séquence attendue figure parmi les 3 premiers résultats de la page 1

### Résultats

| Indicateur | Valeur |
|------------|--------|
| Score top 3 (séquence attendue dans les 3 premiers résultats) | à mesurer |
| Rang moyen (pénalité = 21 si absente de la page 1) | à mesurer |
| Requêtes dans le top 3 | à mesurer / 20 |
| Requêtes ratées | à mesurer |

> **À mesurer.** Le serveur local (backend + pgvector) n'était pas actif lors
> de la rédaction de ce fichier. Relancer une fois Docker Compose démarré :
>
> ```powershell
> python scripts/mesure_recherche.py --url http://localhost:8000
> ```
>
> Aucun chiffre n'est inventé ; les valeurs ci-dessus seront complétées à la
> première mesure réelle.

### Requêtes ratées (analyse qualitative)

> À compléter après la mesure. Les requêtes ratées seront listées ici avec
> le titre attendu, le premier résultat obtenu et une explication honnête
> (thème absent de la base de démo, ambiguïté de la requête, etc.).

### Reproductibilité

```powershell
# Depuis la racine du dépôt
docker compose up -d backend db
# Attendre que la base soit prête, puis :
python scripts/mesure_recherche.py --url http://localhost:8000
# Tests unitaires seuls (sans réseau) :
python scripts/mesure_recherche.py --test
```

---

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
