---
id: M-03
titre: Mesure 3 : coût d'une heure d'audio (temps et kWh)
type: mesure
domaine: Mesures
labels: prototype, business
priorite: P0
milestone: Finale – 25 nov
branche: mesure/M-03-cout-energie
depend_de: P-06 (fait)
taille: S (2 à 4 h)
issue: 68
---

# [M-03] Mesure 3 : coût d'une heure d'audio (temps et kWh)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Finale – 25 nov | Mesures | S (2 à 4 h) | `mesure/M-03-cout-energie` |

**Dépend de** : P-06 (fait)

## Pourquoi

Le slide « Éthique 360° » et l'axe « Planète » citent ≈ 0,008 kWh par heure d'audio. Ce n'est encore qu'**un relevé brut** de CodeCarbon. Il faut le transformer en mesure officielle, avec le temps par étape, et la compléter par une archive parlée.

## Ce qui est déjà prêt

- CodeCarbon est branché dans le worker (`worker/taches.py`) : une ligne JSON par étape dans les journaux, et le rapport `emissions.csv` dans le volume `mesures`.
- Le script `scripts/mesure_cout.py` : relit les journaux et le rapport, et imprime le tableau pour `docs/mesures.md`.
- **Un premier passage existe** : « Tunis chante et danse », 1 h 07 d'audio (surtout musique et danse), préparé le 20 novembre 2026 en 19 min 12 s, pour 0,00915 kWh (ordinateur portable i7-13620H).

## Ce qui reste à faire

1. **Récupérer les journaux du worker avant tout `docker compose down`** (qui supprimerait le conteneur et ses journaux) : `docker compose logs worker --no-log-prefix > worker.log` et `docker compose cp worker:/srv/mesures/emissions.csv emissions.csv`, hors du dépôt.
2. **Lancer le script** sur le passage du 20 novembre : `python scripts/mesure_cout.py --logs worker.log --emissions emissions.csv --duree-audio 1:06:47`.
3. **Second passage, sur une archive parlée** d'au moins 10 minutes (un témoignage), avec toutes les étapes cochées. Un passage de 10 minutes donne une heure par **extrapolation**, écrite comme telle.
4. **Publier** dans `docs/mesures.md` et le README : temps par étape, kWh, CO₂ (Tunisie), machine, date.
5. **Écrire les limites** : estimation logicielle (CodeCarbon), pas un wattmètre ; ordinateur portable, pas la VM ; deux archives seulement.

## Critères d'acceptation

- [ ] Tableau recopié tel que le script l'imprime, pour les deux archives
- [ ] Toute extrapolation est signalée
- [ ] Le slide et le README citent le chiffre mesuré, avec ses limites

## Règles

Angle « Planète » de la démarche éthique ; règle 5.
