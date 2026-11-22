---
id: M-04
titre: Mesure 4 : qualité des sous-titres traduits (chrF)
type: mesure
domaine: Mesures
labels: prototype, langues, ia
priorite: P1
milestone: Finale – 25 nov
branche: mesure/M-04-qualite-sous-titres
depend_de: P-04 (fait)
taille: S (2 à 4 h)
issue: 204
---

# [M-04] Mesure 4 : qualité des sous-titres traduits (chrF)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Mesures | S (2 à 4 h) | `mesure/M-04-qualite-sous-titres` |

**Dépend de** : P-04 (fait)

## Pourquoi

Le français est notre langue passerelle : la qualité des sous-titres français conditionne l'impact francophone (15 % de la note de finale). Aucun chiffre publié n'existe pour M2M-100 418M dans nos langues : il faut le mesurer nous-mêmes.

## Ce qu'il faut faire

1. **Référence (équipe)** : environ 20 phrases réellement dites dans nos archives (arabe, derja transcrite, anglais…), traduites en français **à la main** par un membre de l'équipe, relues par un second.
2. **Script** `scripts/mesure_sous_titres.py` : traduit les mêmes phrases avec le modèle du pipeline (réglages de `worker/pipelines/sous_titres.py`), calcule le **chrF** (sacrebleu) par langue et au total, imprime un tableau.
3. **Hors du dépôt** : les phrases sources et la référence (elles viennent des archives).
4. **Publier** dans `docs/mesures.md` : chrF par langue, nombre de phrases, exemples de bonnes et de mauvaises traductions, limites.

## Critères d'acceptation

- [ ] Référence relue par deux personnes
- [ ] Score calculé par le script, sans chiffre écrit à la main
- [ ] Limites écrites (petit échantillon, une seule personne traductrice)

## Règles

5 (tout en local), 6 (les sous-titres restent relus par l'archiveur).
