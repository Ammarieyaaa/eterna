# Mesures — Eterna

Cinq mesures, faites sur une machine de l'équipe (la derja et la traduction sur des jeux
publics annotés, les autres sur nos archives de démo) :

1. **Transcription de la derja** : taux d'erreur (WER) de Whisper et du modèle LinTO adapté au tunisien.
2. **Recherche** : part des 20 requêtes de test où la bonne séquence est dans le top 3.
3. **Coût** : temps et kWh pour traiter une heure d'audio.
4. **Sous-titres** : chrF des traductions en français ([détail](mesures/sous-titres-et-titres.md)).
5. **Titres de l'IA** : part gardée par le relecteur, et ce qu'elle vaut ([détail](mesures/sous-titres-et-titres.md)).

**Aucun chiffre n'est écrit à la main.** Chaque tableau ci-dessous est la sortie d'un script
du dépôt, recopiée avec sa date et sa machine. Tant qu'une mesure n'est pas faite, elle
s'écrit « à mesurer ». Les audios, la référence et les transcriptions restent hors du
dépôt (sur Drive ou dans un dossier local), et tout tourne en local (règle 5).

## Résumé

| Mesure | Résultat | Date | Détail |
|---|---|---|---|
| WER sur la derja, Whisper (sans `LINTO_DERJA`) | **82,8 %** | 22 nov. 2026 | [Mesure 1](#mesure-1--transcription-de-la-derja-wer) |
| WER sur la derja, LinTO (dans le produit avec `LINTO_DERJA=true`, avantagé par le jeu de test) | **27,1 %** | 22 nov. 2026 | [Mesure 1](#mesure-1--transcription-de-la-derja-wer) |
| Bonne séquence dans le top 3 | **12 / 20 (60 %)**, en premier : 6 / 20 (30 %) | 22 nov. 2026 | [Mesure 2](#mesure-2--qualité-de-la-recherche-top-3) |
| Temps et kWh pour 1 h d'audio | **17 à 44 min** ; 0,008 à 0,025 kWh estimés (extrapolations) | 20 et 21 nov. 2026 | [Mesure 3](#mesure-3--coût-dune-heure-daudio-temps-et-kwh) |
| Sous-titres français, chrF (FLORES-200) | derja **45,4**, arabe 53,5, anglais 63,6 (44,6, 53,3 et 63,6 avant les réglages du 23 nov.) | 23 nov. 2026 | [Mesure 4](mesures/sous-titres-et-titres.md) |
| Titres et descriptions de l'IA | **20 / 20 gardés, dont 12 avec une erreur claire** (contrôle par IA) | 22 nov. 2026 | [Mesure 5](mesures/sous-titres-et-titres.md) |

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

La mesure du 22 novembre utilise la partie test annotée de
[TunSwitch](https://zenodo.org/records/8370566) (Ben Abdallah et al., 2023, CC BY 4.0) :
110 extraits, 10,2 minutes de derja mêlée de français et d'anglais, transcrits à la main.
Pour la refaire : `test_wavs.zip` et `language_annotation/test_cs.csv`, un `<ID>.wav` et un
`<ID>.txt` par ligne, balises `<fr>` et `<en>` remplacées par une espace, puis la procédure
ci-dessous avec ce dossier comme corpus.

Référence complémentaire, prise dans nos enregistrements (à faire) :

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

Mesure du 2026-11-22, 10,2 min d'audio de référence.
Machine : 13th Gen Intel(R) Core(TM) i7-13620H (16 cœurs logiques), RAM 31,0 Go, aucun (calcul sur CPU), Linux 7.3.5-arch1-1.

| Modèle | WER | CER | Substitutions / suppressions / insertions | Durée de traitement | Temps de calcul par seconde d'audio |
|---|---|---|---|---|---|
| Whisper small (faster-whisper, int8) | 82,8 % | 51,1 % | 899 / 292 / 57 (sur 1507 mots) | 381 s | 0,62 s |
| LinTO linagora/linto-asr-ar-tn-0.1 (Vosk) | 27,1 % | 13,8 % | 238 / 103 / 67 (sur 1507 mots) | 60 s | 0,10 s |

Modèle LinTO : révision `8ad50ec266ecfba2aec33579b4434384c97eb49a`, `vosk-model.zip` de
SHA-256 `64e999b1bc27237e714ff6650fc7bd86d5ce10eb8d410c3495f46496da5d577d`, Apache-2.0.

**Ce que ça veut dire.** Whisper small n'est pas utilisable sur la derja sans tout
relire (règle 6) : il la réécrit souvent en arabe standard et met les mots français en
lettres arabes (99 mots en lettres latines produits, pour 427 dans la référence). Sur ce
jeu, un modèle adapté au tunisien fait trois fois moins d'erreurs, six fois plus vite, et
garde le français en lettres latines (387 sur 427).

**LinTO est dans le produit depuis PX-08**, pour la derja seulement et si
`LINTO_DERJA=true`. Remesuré sur le vrai pipeline le 22 novembre : 27,1 % aussi, en 73 s
(voir [`derja-linto.md`](derja-linto.md)).

### Limites

- **LinTO est avantagé** : les 40 enregistrements du test ont tous d'autres extraits dans
  l'entraînement de TunSwitch, qui a servi à entraîner LinTO. Whisper n'a pas cet avantage.
  Sur des archives jamais vues, l'écart sera sans doute plus petit.
- **Jeu public, pas nos archives** : des extraits courts et récents, pas d'enregistrements
  anciens. Écart au ticket : la référence est annotée par les auteurs de TunSwitch, pas
  relue par deux membres de l'équipe.
- La derja n'a pas d'orthographe fixe : une graphie différente compte comme une erreur.
- 10 minutes : un ordre de grandeur, pas un classement général des modèles.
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

Requêtes commitées et poussées dans `f162485` avant la mesure, lancée une seule fois.
Aucune requête ni réponse attendue n'a été changée ensuite.

Mesure du 2026-11-22, 20 requêtes de `docs/mesures/requetes.json` (SHA-256 `2d193743950f…`).

| Indicateur | Résultat |
|---|---|
| Bonne séquence dans le top 3 | **12 / 20 (60 %)** |
| Bonne séquence en premier | 6 / 20 (30 %) |
| Rang moyen de la bonne séquence (quand elle est trouvée) | 5,1 |
| Bonne séquence absente de la première page | 1 / 20 |

Requêtes ratées (hors du top 3) : 8.

| Requête | Rang de la bonne séquence | Top 3 renvoyé | Cause probable (analyse après coup, non testée) |
|---|---|---|---|
| R01 « un élu marseillais des années 30 qui a retourné sa veste » | 16 | Journal de Raoul ; Un gamin au t-shirt de Mickey ; Émeutes et révolte en Algérie | transcription très abîmée (accent, enregistrement de 1979) et expression imagée (« retourner sa veste » pour « changer de casaque ») |
| R02 « des danseuses traditionnelles sur la scène d'un cabaret populaire » | 6 | Durant les années 20 à Tunis, le narrateur s'est livré à des ; Film de Ned Ali Benayed ; Un spectacle de rue | le bon passage est noyé dans une séquence de plus de 4 minutes ; le premier résultat parle aussi de femmes qui dansent dans des cafés, mais il n'était pas attendu : il reste compté comme raté |
| R05 « une berceuse triste pour un bébé décédé » | 20 | Un poème sur la différence entre le fanatisme et la réalité ; Jeune fille riante ; Un chanteur tragique et son amour pour une femme assassinée | le poème dit la mort par métaphores, sans un mot de la requête |
| R06 « un bey chassé du trône après la Seconde Guerre mondiale » | 7 | Un spectacle de rue ; Remerciements ; Les rescapés de l'armée blanche et leurs débarquements en Té | le titre de « bey » n'est pas prononcé dans ces passages et « Moncef » est transcrit « Montsef » |
| R10 « un vieux restaurant fréquenté par des célébrités » | 5 | Un spectacle de rue ; Ridakalai et son ancien partenaire ; Chanson de la fin des épreuves | le lieu et ses clients célèbres sont dans des phrases séparées, avec des noms propres mal transcrits |
| R14 « un fort abandonné au milieu de l'eau » | 10 | Voyage et revoir ; Les origines et les traditions d'une générosité ; La noblesse perdue et la résistance de Montsef | « fortin » est transcrit « fortain », dans une séquence qui commence sur un autre sujet |
| R18 « une artiste venue de la campagne qui a percé malgré ses parents » | absente | Jeune fille riante ; Un joli petit gosse et ses oiseaux des terrasses ; Un chanteur tragique et son amour pour une femme assassinée | témoignage oral très haché, « bédouine » est transcrit « bidouine » |
| R20 « نحب نشوف التران الصغير متاع تونس » | 13 | Journal de Raoul ; La noblesse perdue et la résistance de Montsef ; Les origines et les traditions d'une générosité | requête en derja contre des transcriptions en français : le modèle de recherche ne fait pas le lien |

### Limites

- **Requêtes écrites par un assistant d'IA, pas par des créateurs.** Il avait lu les
  transcriptions et les titres avant de les écrire, et n'a pas regardé les vidéos. Les
  réponses attendues n'ont pas été relues par l'équipe. À refaire avec des utilisateurs.
- **Corpus étroit** : 92 séquences cherchables, dont 74 d'un seul film ; le reste vient de
  deux dépôts du même témoignage et d'une vidéo presque sans parole.
- **Aucune parole en derja dans le corpus** (tout est transcrit comme du français). La
  mesure ne dit donc pas si une requête en français retrouve une parole en derja. Une
  requête en arabe et une en derja ont été testées : celle en derja échoue.
- **La recherche ne voit pas les images** : elle lit le texte. 15 séquences n'ont aucune
  parole transcrite, et aucune requête ne les vise.
- 20 requêtes : une seule de plus ou de moins déplace le score de 5 points.
- Repère : trois séquences tirées au hasard parmi les 92 donneraient environ 6 % de top 3
  (moyenne, sur les 20 requêtes, de 1 − C(92−k, 3) / C(92, 3), k réponses attendues).
- L'ancienne R01 du scénario de démo a été retirée avant la mesure : le témoignage de
  Le documentaliste en chef n'est pas dans la base mesurée.

---

## Mesure 3 — Coût d'une heure d'audio (temps et kWh)

> Ticket M-03 · issue #68 · mesure dans `worker/taches.py` · tableau par `scripts/mesure_cout.py`

### Résultats

Ordinateur portable de l'équipe, sur processeur, en local (règle 5).

#### Archive 1 : film documentaire en français, musique et danse

Mesure du 2026-11-20, archive `ad0ce0ac…`, 1 h 06 min d'audio.
Les chiffres « pour 1 h » sont une **extrapolation linéaire** de 1 h 06 min mesurées, pas une mesure sur une heure.
Machine : 13th Gen Intel(R) Core(TM) i7-13620H (16 cœurs), RAM 31,0 Go, sans GPU, Linux-7.3.5-arch1-1-x86_64-with-glibc2.41 ; CodeCarbon 3.3.2 hors ligne, mode « machine ».

| Étape | Temps mesuré | Pour 1 h d'audio (extrapolation × 0,9) |
|---|---|---|
| `verification` | 2,8 s | 2,5 s |
| `audio` | 3,3 s | 2,9 s |
| `transcription` | 8 min 36 s | 7 min 44 s |
| `decoupage` | 2 min 54 s | 2 min 36 s |
| `sous_titres` | 0,1 s | 0,1 s |
| `titres` | 7 min 22 s | 6 min 37 s |
| `prix` | 0,0 s | 0,0 s |
| `indexation` | 15,8 s | 14,2 s |
| **Total** (préparation complète) | **19 min 12 s** | **17 min 15 s** |

| Indicateur | Mesuré | Pour 1 h d'audio (extrapolation × 0,9) |
|---|---|---|
| Énergie (kWh) | 0,009150 | 0,008222 |
| Émissions (kg CO₂e, Tunisie) | 0,005160 | 0,004637 |

Part de la mémoire dans l'énergie estimée : 70 % (puissance retenue par CodeCarbon : 20,0 W).

Étapes calculées depuis les heures de fin gardées en base (`verification` compte aussi l'attente dans la file).

#### Archive 2 : programme parlé en derja, avec restauration et sous-titres en trois langues

Mesure du 2026-11-21, archive `50150164…`, 13 min 12 s d'audio.
Les chiffres « pour 1 h » sont une **extrapolation linéaire** de 13 min 12 s mesurées, pas une mesure sur une heure.
Machine : 13th Gen Intel(R) Core(TM) i7-13620H (16 cœurs), RAM 31,0 Go, sans GPU, Linux-7.3.5-arch1-1-x86_64-with-glibc2.41 ; CodeCarbon 3.3.2 hors ligne, mode « machine ».

| Étape | Temps mesuré | Pour 1 h d'audio (extrapolation × 4,5) |
|---|---|---|
| `verification` | 2,5 s | 11,2 s |
| `audio` | 0,7 s | 3,1 s |
| `restauration` | 1 min 33 s | 7 min 04 s |
| `transcription` | 4 min 13 s | 19 min 08 s |
| `decoupage` | 56,8 s | 4 min 18 s |
| `sous_titres` | 32,5 s | 2 min 28 s |
| `titres` | 2 min 23 s | 10 min 52 s |
| `prix` | 0,0 s | 0,1 s |
| `indexation` | 6,2 s | 28,1 s |
| **Total** (préparation complète) | **9 min 46 s** | **44 min 23 s** |

| Indicateur | Mesuré | Pour 1 h d'audio (extrapolation × 4,5) |
|---|---|---|
| Énergie (kWh) | 0,005528 | 0,025110 |
| Émissions (kg CO₂e, Tunisie) | 0,003117 | 0,014161 |

Part de la mémoire dans l'énergie estimée : 59 % (puissance retenue par CodeCarbon : 20,0 W).

Étapes calculées depuis les heures de fin gardées en base (`verification` compte aussi l'attente dans la file).

### Limites

- **Le kWh est une estimation logicielle**, pas une lecture de wattmètre. Une grande part
  vient d'une puissance fixe supposée pour la mémoire, et la puissance retenue pour le
  processeur (9 à 14 W) semble basse pour ce travail : la vraie consommation est
  probablement plus élevée.
- **Deux archives, deux traitements différents** : la seconde ajoute la restauration et la
  traduction des sous-titres. L'écart (17 à 44 min) ne vient pas de la seule langue.
- **Ordinateur portable, pas un serveur.** Le temps dépend de la machine et de sa charge.
- **Une seule passe par archive**, et les durées « pour 1 h » sont extrapolées.
- Les journaux du worker ont été perdus quand le conteneur a été recréé. Les temps par
  étape viennent des heures de fin gardées en base ; le total et l'énergie viennent du
  rapport CodeCarbon d'origine, retrouvé par son heure de fin.
- Coût en dinars : à mesurer, le tarif de l'électricité reste à sourcer. Comparaison avec
  une API en ligne : à mesurer.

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

Les journaux disparaissent avec le conteneur (`down`, ou reconstruction de l'image). Sans
eux, exporter les colonnes `archive_id, etape, cree_le, modifie_le` de `tache_preparation`
pour l'archive, en CSV, et remplacer `--logs` par `--etapes etapes.csv`.

Si l'audio ne dure pas une heure, le script l'écrit lui-même : « extrapolation linéaire ».
