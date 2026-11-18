# Mesures — Eterna

Trois mesures, faites sur nos propres données et sur une machine de l'équipe :

1. **Transcription de la derja** : taux d'erreur (WER) de Whisper et du modèle LinTO adapté au tunisien.
2. **Recherche** : part des 20 requêtes de test où la bonne séquence est dans le top 3.
3. **Coût** : temps et kWh pour traiter une heure d'audio.

**Aucun chiffre n'est écrit à la main.** Chaque tableau ci-dessous est la sortie d'un script
du dépôt, recopiée avec sa date et sa machine. Tant qu'une mesure n'est pas faite, elle
s'écrit « à mesurer ». Les audios, la référence et les transcriptions restent hors du
dépôt (sur Drive ou dans un dossier local), et tout tourne en local (règle 5).

## Résumé

| Mesure | Résultat | Date | Détail |
|---|---|---|---|
| WER sur la derja, Whisper | à mesurer | — | [Mesure 1](#mesure-1--transcription-de-la-derja-wer) |
| WER sur la derja, LinTO | à mesurer | — | [Mesure 1](#mesure-1--transcription-de-la-derja-wer) |
| Bonne séquence dans le top 3 | à mesurer | — | [Mesure 2](#mesure-2--qualité-de-la-recherche-top-3) |
| Temps et kWh pour 1 h d'audio | à mesurer | — | [Mesure 3](#mesure-3--coût-dune-heure-daudio-temps-et-kwh) |

Les commandes ci-dessous marchent dans PowerShell comme dans Git Bash, depuis la racine
du dépôt, avec la pile lancée (`docker compose up -d`). Le dossier de travail
`$HOME/eterna-mesures` est hors du dépôt.

---

## Mesure 1 — Transcription de la derja (WER)

> Ticket M-01 · issue #66 · script `notebooks/mesure_wer.py`

### Ce qu'on compare

| Modèle | Détail |
|---|---|
| Whisper `small` | faster-whisper, int8, sur CPU, **avec les réglages du pipeline** (P-02) : ce que le produit fait vraiment |
| LinTO `linagora/linto-asr-ar-tn-0.1` | modèle Kaldi adapté au tunisien, lu avec Vosk, licence Apache-2.0 ; publié avec l'article LinTO (`docs/sources.md`, n° 8) |

On peut ajouter un autre modèle Whisper (`--whisper medium`) s'il est téléchargé.

### Référence

- **5 minutes** de derja, prises dans les témoignages enregistrés **avec l'accord des intervenants**.
- Transcrites à la main, puis **relues par deux personnes** de l'équipe.
- Conventions (celles des jeux de données LinTO) : derja en écriture arabe, mots français
  en lettres latines, nombres en chiffres ; `[rires]`, `[inaudible]`… entre crochets sont ignorés.
- Un fichier par extrait, du même nom que l'audio : `extrait1.wav` + `extrait1.txt` (UTF-8).
- **Hors du dépôt** : le script refuse un corpus ou un dossier de sortie situé dans le dépôt.

### Normalisation (appliquée pareil à la référence et aux modèles)

Minuscules ; ponctuation et symboles retirés (y compris `، ؛ ؟ « »`) ; voyelles brèves
(tachkil) et tatwil retirés ; `أ إ آ ٱ` → `ا`, `ى` → `ي`, `ة` → `ه` ; chiffres arabes
orientaux écrits en chiffres latins ; espaces unifiées. Le WER et le CER sont calculés
avec jiwer sur **tout le corpus** (et non en moyenne des extraits).

### Procédure

```bash
# 1. Une seule fois : le modèle LinTO (542 Mo) dans le volume des modèles du worker
docker compose run --rm -v "${PWD}/notebooks:/srv/notebooks:ro" worker python /srv/notebooks/mesure_wer.py --telecharger-linto /srv/modeles/linto

# 2. Les extraits et leur référence dans $HOME/eterna-mesures/derja (hors du dépôt), puis :
docker compose run --rm -v "${PWD}/notebooks:/srv/notebooks:ro" -v "$HOME/eterna-mesures:/mesures" worker sh -c "pip install -q --user --no-warn-script-location --disable-pip-version-check -r /srv/notebooks/requirements-mesures.txt && python /srv/notebooks/mesure_wer.py --corpus /mesures/derja --whisper small --linto /srv/modeles/linto --sortie /mesures/resultats"
```

Le script imprime le tableau à recopier ci-dessous. Le détail par extrait et les textes
produits vont dans `$HOME/eterna-mesures/resultats` (hors du dépôt) : ils servent à
expliquer les erreurs.

### Résultats

> **À mesurer.**

| Modèle | WER | CER | Substitutions / suppressions / insertions | Durée de traitement | Temps de calcul par seconde d'audio |
|---|---|---|---|---|---|
| Whisper `small` | à mesurer | à mesurer | à mesurer | à mesurer | à mesurer |
| LinTO `linto-asr-ar-tn-0.1` | à mesurer | à mesurer | à mesurer | à mesurer | à mesurer |

### Limites

- 5 minutes et deux intervenants : un ordre de grandeur, pas un classement général des modèles.
- Les chiffres publiés par LinTO sur ses propres jeux de test ne sont pas comparables aux
  nôtres : on ne cite que ce que nous avons mesuré sur notre référence.
- La normalisation choisie (lettres unifiées, ponctuation retirée) baisse le WER des deux
  modèles de la même façon ; elle est décrite ici pour pouvoir refaire la mesure.

---

## Mesure 2 — Qualité de la recherche (top 3)

> Ticket M-02 · issue #67 · script `scripts/mesure_recherche.py` · requêtes `docs/mesures/requetes.json`

### Méthode

1. Écrire les **20 requêtes** et, pour chacune, la ou les séquences attendues (titre exact
   validé en C6, ou id), dans `docs/mesures/requetes.json`, **avant** de lancer la mesure.
2. **Commiter ce fichier avant la mesure** : l'historique git prouve que les requêtes n'ont
   pas été changées après avoir vu les résultats. Le script imprime l'empreinte SHA-256 du
   fichier utilisé.
3. Lancer la mesure sur les archives de démo traitées et signées à l'avance (seules les
   séquences validées sont cherchables, règle 1) :

```bash
python scripts/mesure_recherche.py --url http://localhost:8000
```

Le script refuse de calculer tant qu'une requête ou une réponse attendue manque. Il interroge
seulement notre API (`GET /recherche`), en restant sous sa limite de 30 requêtes par minute.

### Résultats

> **À mesurer.**

| Indicateur | Résultat |
|---|---|
| Bonne séquence dans le top 3 | à mesurer |
| Bonne séquence en premier | à mesurer |
| Rang moyen de la bonne séquence (quand elle est trouvée) | à mesurer |

**Requêtes ratées** : à mesurer. Elles seront toutes listées, avec ce que la recherche a
renvoyé et l'explication ; on ne change jamais une requête ratée pour améliorer le score.

---

## Mesure 3 — Coût d'une heure d'audio (temps et kWh)

> Ticket M-03 · issue #68 · mesure dans `worker/taches.py` · tableau par `scripts/mesure_cout.py`

### Machine de référence

| Composant | Détail |
|-----------|--------|
| CPU | à renseigner lors de la mesure |
| RAM | à renseigner lors de la mesure |
| GPU | aucun : traitement sur CPU, en local (règle éthique n° 5) |
| OS | à renseigner lors de la mesure |
| Outil de mesure | [CodeCarbon](https://mlco2.github.io/codecarbon/), mode hors ligne : aucune donnée envoyée à l'extérieur |

---

### Résultats — traitement d'une heure d'audio

> **À mesurer.** Aucune mesure n'a encore été faite : les chiffres seront écrits ici
> à partir du rapport `emissions.csv` de CodeCarbon et des logs `eterna.mesure` du worker.
> Si la mesure porte sur 10 minutes d'audio, le résultat pour une heure sera
> **signalé comme une extrapolation** (× 6).

#### Temps par étape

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

#### Énergie et émissions

| Indicateur | Valeur | Méthode |
|------------|--------|---------|
| Consommation électrique (kWh) | à mesurer | CodeCarbon : compteurs du processeur quand le système les expose, sinon estimation à partir de sa puissance nominale |
| Émissions CO₂ équivalent | à mesurer | calculées par CodeCarbon pour la Tunisie (`country_iso_code="TUN"`) |
| Coût électrique | à mesurer | tarif à sourcer dans `docs/sources.md` avant de l'écrire |

> Tout le traitement reste sur la machine (règle éthique n° 5) : aucune archive n'est
> envoyée à une API d'IA en ligne. Comparaison avec une API en ligne : à mesurer.

---

### Méthode de mesure (CodeCarbon)

```python
# worker/taches.py — point d'entrée RQ
from codecarbon import OfflineEmissionsTracker

# Mode hors ligne : le pays est donné, CodeCarbon n'interroge aucun service en ligne.
tracker = OfflineEmissionsTracker(
    project_name="eterna",
    country_iso_code=os.environ.get("CODECARBON_PAYS", "TUN"),
    output_dir=os.environ.get("CODECARBON_OUTPUT_DIR") or "/srv/mesures",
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

Le rapport CSV est écrit dans `CODECARBON_OUTPUT_DIR` (variable d'environnement),
sinon dans `/srv/mesures`, le volume Docker `mesures` : **hors du dépôt**. Aucune archive, aucun secret n'est inclus dans ce rapport.

### Procédure

```bash
# 1. Worker à jour (volume `mesures` pour le rapport CodeCarbon)
docker compose up -d --build worker

# 2. Déposer une archive de démo d'au moins 10 minutes (écran C3), toutes les étapes cochées,
#    et attendre la fin de la préparation (écran C4).

# 3. Récupérer les mesures, hors du dépôt
docker compose logs worker --no-log-prefix > "$HOME/eterna-mesures/worker.log"
docker compose cp worker:/srv/mesures/emissions.csv "$HOME/eterna-mesures/emissions.csv"

# 4. Tableau à recopier ci-dessus (durée réelle de l'audio traité)
python scripts/mesure_cout.py --logs "$HOME/eterna-mesures/worker.log" --emissions "$HOME/eterna-mesures/emissions.csv" --duree-audio 10:00
```

Si l'audio ne dure pas une heure, le script l'écrit lui-même : « extrapolation linéaire ».
