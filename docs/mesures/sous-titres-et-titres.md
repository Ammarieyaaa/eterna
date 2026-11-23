# Mesures 4 et 5 : sous-titres français et titres proposés par l'IA

> Tickets M-04 (issue #204) et M-05 (issue #205). **M-04 est mesurée** sur un jeu public de
> traductions humaines ; **M-05 est mesurée** par une relecture humaine, avec un contrôle du
> fond. Comme pour les autres mesures (`../mesures.md`), aucun chiffre n'est écrit à la main.

## Mesure 4 : qualité des sous-titres français (chrF)

### Ce que l'équipe prépare

Un fichier `~/eterna-mesures/sous-titres/reference.tsv` (UTF-8, colonnes séparées par des
tabulations), **hors du dépôt**, avec au moins 20 phrases :

| langue | source | reference | traducteur | relecteur |
|---|---|---|---|---|
| `derja`, `ar`, `en`… | la phrase dite, en écriture de sa langue | sa traduction française, à la main | qui a traduit | qui a relu (une autre personne) |

- Des phrases réellement dites dans des enregistrements dont on a les droits et l'accord.
  Le corpus de M-01, déjà transcrit et relu, convient.
- Aucune aide d'un traducteur automatique, pas même les sous-titres d'Eterna.

### Lancer

```bash
docker compose run --rm -v "${PWD}/scripts:/srv/scripts:ro" -v "${PWD}/notebooks:/srv/notebooks:ro" -v "$HOME/eterna-mesures:/mesures" worker sh -c "pip install -q --user --no-warn-script-location --disable-pip-version-check -r /srv/notebooks/requirements-sous-titres.txt && PYTHONPATH=/srv/backend:/srv/worker python /srv/scripts/mesure_sous_titres.py --reference /mesures/sous-titres/reference.tsv --detail /mesures/sous-titres/detail.tsv"
```

Le tableau imprimé se publie. Le détail par phrase reste hors du dépôt : il sert à choisir
des exemples de bonnes et de mauvaises traductions.

### Résultats sur FLORES-200

**Mesure du 2026-11-23, après les réglages de décodage** (faisceau de 4, jamais trois mots
répétés, sortie bornée ; voir `worker/pipelines/sous_titres.py`), 3036 phrases :

| Langue source | Phrases | chrF | Phrases sous 30 |
|---|---|---|---|
| ar | 1012 | 53,5 | 21 |
| derja | 1012 | **45,4** | **115** |
| en | 1012 | 63,6 | 9 |
| **Total** | **3036** | **54,2** | |

Aucune phrase de derja ne part plus en boucle (6 avant). Aucune langue ne recule. Le
décodage prend environ 1,5 fois plus de temps qu'avant.

Ne se voient pas sur FLORES, mais servent sur une vraie transcription LinTO :

- **la derja passe par le français** : derja → français, puis français → autres langues ;
- **un passage français d'au moins 3 mots** dans la derja est gardé tel quel (en dessous,
  un sigle ou un nom reste dans la phrase : le découper coûtait 3 points sur FLORES) ;
- **les passages sans ponctuation sont traduits ensemble** (jusqu'à 30 mots, 1 s d'écart
  au plus), au lieu de bout par bout.

Mesure précédente, du 2026-11-22 (faisceau de 2), 3036 phrases, cible français, chrF sacrebleu.

| Langue source | Phrases | chrF |
|---|---|---|
| ar | 1012 | 53,3 |
| derja | 1012 | 44,6 |
| en | 1012 | 63,6 |
| **Total** | **3036** | **53,8** |

`derja` est l'arabe tunisien écrit de FLORES (`aeb_Arab`), traduit comme de l'arabe, ce que
fait le pipeline. `ar` est l'arabe standard (`arb_Arab`), `en` l'anglais.

**Ce que ça veut dire.** La traduction de la derja est nettement moins bonne que celle de
l'arabe standard, elle-même moins bonne que celle de l'anglais. 128 phrases de derja sur
1 012 sont sous 30 (23 en arabe standard, 9 en anglais), et le modèle peut alors produire
un texte sans rapport avec la phrase. **Les sous-titres français tirés de la derja ne
peuvent pas être publiés sans relecture** (règle 6).

Exemples en derja : la pire, la médiane et la meilleure parmi les phrases de moins de
120 caractères (référence française).

| chrF | Référence humaine | Traduction du pipeline |
|---|---|---|
| 10,8 | Toutes les entrées des grottes, qui ont été baptisées « Les sept sœurs », ont un diamètre d’au moins 100 à 250 mètres. | Le « Sentiment de la vie » de la famille, qui est « Sentiment de la vie » de la famille… *(répété en boucle)* |
| 42,1 | À un moment donné, un membre de la foule a brandi la tête d'un garde royal tué à Versailles devant la reine terrorisée. | Un groupe de gangs a mis en scène une bande de garde royale tuée à Versailles devant la reine attaquée. |
| 92,7 | Les opinions d'Aristote sur toutes les questions scientifiques, y compris la psychologie, ont été acceptées. | Les opinions d'Aristote ont été acceptées sur toutes les questions scientifiques, y compris la psychologie. |

### D'où vient la référence

- [FLORES-200](https://github.com/facebookresearch/flores) (Meta, projet NLLB), licence
  CC BY-SA 4.0, partie `devtest`, 1 012 phrases par langue traduites et vérifiées par des
  professionnels. Les exemples ci-dessus en sont tirés, sous la même licence.
- `flores200_dataset.tar.gz`, SHA-256
  `b8b0b76783024b85797e5cc75064eb83fc5288b41e9654dabc7be6ae944011f6`.
- Le fichier de référence met chaque ligne de `aeb_Arab`, `arb_Arab` et `eng_Latn` face à
  la même ligne de `fra_Latn`, avec les langues `derja`, `ar` et `en`. Même script, même
  modèle et mêmes réglages que le pipeline, en local (règle 5) : aucune archive envoyée.

### Résultats sur nos archives

> **À mesurer**, avec les 20 phrases de l'équipe (procédure ci-dessus). C'est l'écart au
> ticket : le score publié ne porte pas sur nos archives.

### Limites

- **FLORES, ce sont des phrases écrites et encyclopédiques**, pas de la parole d'archive.
  Son arabe tunisien partage en moyenne plus de la moitié de ses mots avec l'arabe
  standard : la derja parlée sera probablement moins bien traduite encore.
- **La source est propre.** Dans le produit, le modèle traduit la transcription
  automatique, avec ses erreurs : le score réel sera plus bas.
- Le chrF n'est pas un pourcentage de phrases justes.
- Pour la mesure sur nos archives : une vingtaine de phrases et une seule personne qui
  traduit, donc un ordre de grandeur.
- chrF compare des suites de lettres : une bonne traduction formulée autrement est pénalisée.
- La source est la phrase transcrite à la main : on mesure la traduction seule, sans les
  erreurs de transcription (mesurées par M-01).
- M2M-100 ne connaît pas la derja : elle est traduite comme de l'arabe.

## Mesure 5 : titres et descriptions de l'IA gardés par l'archiveur

### Ce qui est enregistré

À chaque préparation, la ligne `titres_proposes` du journal garde le titre et la description
proposés pour chaque séquence. Le parcours de l'archiveur (C6) ne change pas. Le journal ne
s'efface pas (règle 12) : ces textes y restent, même si la séquence est retirée ensuite.

**Les archives préparées avant ce changement ne sont pas mesurables** : leurs propositions
ont été écrasées par les corrections.

### Ce que l'équipe prépare

Déposer une archive dont on a les droits, la laisser se préparer, relire chaque titre et
chaque description en C6 comme le ferait un archiveur (vidéo à l'appui, sans tout valider
d'un clic), puis signer.

### Lancer

```bash
docker compose exec -T db sh -c 'psql -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < scripts/mesure_titres.sql > "$HOME/eterna-mesures/titres.csv"
python scripts/mesure_titres.py --export "$HOME/eterna-mesures/titres.csv"
```

« Retouché » : au plus 30 % des caractères changés. « Réécrit » : davantage.

### Résultats

**À lire ensemble : tout a été gardé, et la majorité de ce qui a été gardé comporte une
erreur. Le taux « gardé » ne mesure donc pas la qualité des titres et des descriptions.**

Mesure du 2026-11-22, 20 séquences publiées avec une proposition de l'IA.
À part : 0 sans parole (titre construit sans IA), 0 sans proposition conservée.

| Décision de l'archiveur | Titres | Descriptions |
|---|---|---|
| gardé | 20 / 20 (100 %) | 20 / 20 (100 %) |
| retouché | 0 / 20 (0 %) | 0 / 20 (0 %) |
| réécrit | 0 / 20 (0 %) | 0 / 20 (0 %) |

Contrôle du fond des 20 fiches gardées telles quelles :

| Verdict du contrôle | Fiches |
|---|---|
| erreur claire | 12 / 20 (60 %) |
| douteux | 4 / 20 (20 %) |
| sans erreur relevée | 4 / 20 (20 %) |

Le détail du contrôle, séquence par séquence, est dans [`m05-audit.csv`](m05-audit.csv).
Deux des erreurs sont des descriptions coupées en pleine phrase, vers 400 caractères.

**Ce que ça veut dire.** Les textes du modèle sont bien écrits, donc ils paraissent justes :
un relecteur de bonne foi les valide (biais d'automatisation). Le marquage « proposé par
l'IA » et la signature (règles 6 et 9) restent indispensables, mais ils ne suffisent pas.
Pistes : rejeter les textes coupés, montrer à l'archiveur le passage source de chaque phrase
(comme la fiche culturelle, P-15), un modèle plus grand.

### Comment ce résultat a été obtenu

Les propositions passées étant écrasées, la procédure ci-dessus n'était pas applicable :

1. 20 séquences publiées d'au moins 100 caractères de parole, tirées au hasard de façon
   reproductible (tri sur `md5(id || 'M-05')`).
2. Propositions refaites par le pipeline (même modèle, même consigne, même validation), sans
   écriture en base, et figées avant la relecture (SHA-256 `116153a03aa99d2674ce9905c71fa489f21deb45875183d049fe87469d9498a6`).
3. Relecture par **un membre de l'équipe**, dans une fiche hors de C6, préremplie avec la
   proposition, avec la vidéo et la transcription à portée de clic.
4. Après coup, contrôle du fond **par un assistant d'IA (Claude), à partir des seules
   transcriptions automatiques**, sans les vidéos :
   `python scripts/mesure_titres.py --export <relecture.csv> --audit docs/mesures/m05-audit.csv`.

### Limites

- Dans les tableaux, « archiveur » désigne ce membre de l'équipe : ce n'en est pas un vrai.
- **Le contrôle peut se tromper** : il vient d'une IA, qui n'a pas vu les vidéos, et il n'a pas
  été relu par un humain. Une erreur de transcription peut lui faire voir une erreur de titre.
- La fiche préremplie, où ne rien toucher vaut « gardé », favorise le taux de 100 %.
- Peu d'archives, relues par l'équipe et non par de vrais archiveurs.
- Un titre gardé n'est pas forcément bon : il a seulement été accepté.
- Les séquences sans parole (titre construit sans IA) sont comptées à part.
