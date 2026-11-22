# Mesures 4 et 5 : sous-titres français et titres proposés par l'IA

> Tickets M-04 (issue #204) et M-05 (issue #205). Les outils sont prêts et testés.
> **Les résultats sont à mesurer** : il manque des données humaines. Comme pour les autres
> mesures (`../mesures.md`), aucun chiffre n'est écrit à la main.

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

### Résultats

> **À mesurer.**

### Limites

- Une vingtaine de phrases et une seule personne qui traduit : un ordre de grandeur.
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

> **À mesurer.**

### Limites

- Peu d'archives, relues par l'équipe et non par de vrais archiveurs.
- Un titre gardé n'est pas forcément bon : il a seulement été accepté.
- Les séquences sans parole (titre construit sans IA) sont comptées à part.
