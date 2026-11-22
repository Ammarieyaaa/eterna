---
id: M-02
titre: Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)
type: mesure
domaine: Mesures
labels: prototype, ia
priorite: P0
milestone: Finale – 25 nov
branche: mesure/M-02-qualite-recherche
depend_de: P-08 (fait)
taille: S (2 à 4 h)
issue: 67
---

# [M-02] Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Finale – 25 nov | Mesures | S (2 à 4 h) | `mesure/M-02-qualite-recherche` |

**Dépend de** : P-08 (fait)

## Pourquoi

« La recherche marche » doit se prouver. C'est la mesure la plus rapide à obtenir, et la plus parlante pour le jury : *« sur 20 recherches écrites à l'avance, X trouvent la bonne séquence dans les 3 premiers résultats »*.

## Ce qui est déjà prêt

- Le script `scripts/mesure_recherche.py` : interroge `GET /recherche`, calcule le top 3, le top 1 et le rang moyen, refuse de calculer tant qu'une requête est incomplète, imprime l'empreinte SHA-256 du fichier de requêtes.
- Le fichier `docs/mesures/requetes.json`, **mais 19 requêtes sur 20 sont encore « à compléter »** : seule R01 (le témoignage du documentaliste en chef) est écrite.

## Ce qui reste à faire

1. **Publier les archives de démo** dans la base locale (signées, donc cherchables) : les témoignages (`scripts/charger_demo.py`), « Tunis chante et danse », et toute archive réellement déposée. Attention : les exemples de la page d'accueil (Hanoï, Montréal, Annaba) sont des **photos d'illustration**, pas des archives : une requête ne compte que si sa séquence attendue existe vraiment dans la base.
2. **Écrire les 19 requêtes manquantes, avant toute recherche**, avec la ou les séquences attendues (titre validé en C6). Varier :
   - des requêtes **en français** qui doivent trouver une parole **en derja** ;
   - des descriptions de **scène** (« une caravane de chameaux le long d'une avenue ») ;
   - des **lieux et des époques** (« une rue de Montréal vers 1910 ») ;
   - quelques requêtes **difficiles**, sans mot commun avec la transcription.
3. **Commiter `requetes.json` avant de lancer la mesure** : l'historique git prouve que les requêtes n'ont pas été adaptées aux résultats.
4. **Lancer** `python scripts/mesure_recherche.py --url http://localhost:8000` (pile lancée).
5. **Publier** dans `docs/mesures.md` et le README : top 3, top 1, rang moyen, date, **toutes les requêtes ratées** avec ce que la recherche a renvoyé et pourquoi.

## Critères d'acceptation

- [ ] 20 requêtes complètes, commitées avant la mesure
- [ ] Score publié avec la date et l'empreinte du fichier de requêtes
- [ ] Les requêtes ratées sont listées, et aucune n'est réécrite pour améliorer le score

## Règles

1 et 10 : seules les séquences publiées et non retirées sont cherchables.
