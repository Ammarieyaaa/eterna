---
id: M-05
titre: Mesure 5 : titres proposés par l'IA gardés par l'archiveur
type: mesure
domaine: Mesures
labels: prototype, ia
priorite: P1
milestone: Finale – 25 nov
branche: mesure/M-05-qualite-titres
depend_de: P-12 (fait)
taille: M (½ à 1 jour)
issue: 205
---

# [M-05] Mesure 5 : titres proposés par l'IA gardés par l'archiveur

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Mesures | M (½ à 1 jour) | `mesure/M-05-qualite-titres` |

**Dépend de** : P-12 (fait)

## Pourquoi

« Et si l'IA se trompe ? » La meilleure réponse est un chiffre : quelle part des titres et descriptions proposés par l'IA l'archiveur garde-t-il sans les modifier, les corrige-t-il, ou les réécrit-il entièrement ?

## Le problème aujourd'hui

Le titre proposé par l'IA est **écrasé** quand l'archiveur le modifie en C6 : on ne peut pas comparer après coup. Il faut d'abord garder la proposition.

## Ce qu'il faut faire

1. **Garder la proposition** (P-12) : enregistrer le titre et la description proposés (par exemple dans le journal, détail de l'action « titres proposés », ou dans un champ dédié), sans changer ce que voit l'archiveur.
2. **Script** `scripts/mesure_titres.py` : pour chaque séquence publiée, compare la proposition et la version validée (identique, retouchée par distance d'édition faible, réécrite), et imprime un tableau.
3. **Préparer quelques archives de démo** de bout en bout, en relisant honnêtement les titres comme le ferait un archiveur.
4. **Publier** dans `docs/mesures.md` : part gardée, retouchée, réécrite ; exemples ; limites (peu d'archives, relues par l'équipe).

## Critères d'acceptation

- [ ] Les propositions de l'IA sont conservées sans changer le parcours C6
- [ ] Tests : la proposition est gardée même quand l'archiveur modifie le titre
- [ ] Tableau imprimé par le script, avec la date

## Règles

6 et 9 (l'archiveur relit et valide tout), 12 (journal).
