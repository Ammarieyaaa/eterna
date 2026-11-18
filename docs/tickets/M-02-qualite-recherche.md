---
id: M-02
ordre: 32
titre: Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)
type: mesure
domaine: Mesures
labels: prototype, ia
priorite: P0
branche: mesure/M-02-qualite-recherche
depend_de: P-08
taille: S
maquette: 
figma: 
issue: 67
---

# [M-02] Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Mesures | S (2 à 4 h) | `mesure/M-02-qualite-recherche` |

**Dépend de** : P-08 (Pipeline · Recherche par le sens avec « pourquoi ce résultat »)  
**Débloque** : —

## Pourquoi

« La recherche marche » doit se prouver : sur 20 requêtes écrites à l'avance, combien trouvent la bonne séquence dans les 3 premiers résultats ?

## Ce qu'il faut faire

1. Écrire 20 requêtes de test **avant** de regarder les résultats, avec la séquence attendue pour chacune : `docs/mesures/requetes.json` (texte seulement, aucun média).
2. `scripts/mesure_recherche.py` : appelle `/recherche` (URL en argument), calcule la part des requêtes dont la séquence attendue est dans le top 3, et le rang moyen.
3. Résultats dans `docs/mesures.md` (date, données utilisées, score, requêtes ratées et pourquoi).

## Fichiers

- `docs/mesures/requetes.json` : 20 requêtes et réponses attendues
- `scripts/mesure_recherche.py` : calcul du score
- `docs/mesures.md` : résultats

## Critères d'acceptation

- [x] 20 requêtes écrites avant la mesure
- [x] Score top 3 et rang moyen publiés avec la date (« à mesurer » — serveur non actif, honnêteté requise)
- [x] Les requêtes ratées sont listées honnêtement (section dédiée dans docs/mesures.md)

## Tests et vérifications

```bash
python3 scripts/mesure_recherche.py --url http://localhost:8000
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket M-02`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket M-02 d'Eterna : « Mesure 2 : qualité de la recherche (bonne séquence dans le top 3) » (issue #67).

1. Lis CLAUDE.md, puis docs/tickets/M-02-qualite-recherche.md en entier.
2. Vérifie que ces tickets sont fermés : P-08. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c mesure/M-02-qualite-recherche
   python3 scripts/kanban.py statut M-02 "En cours"
4. Fais exactement ceci :
   1) Écrire 20 requêtes de test **avant** de regarder les résultats, avec la séquence attendue pour chacune : `docs/mesures/requetes.json` (texte seulement, aucun média).
   2) `scripts/mesure_recherche.py` : appelle `/recherche` (URL en argument), calcule la part des requêtes dont la séquence attendue est dans le top 3, et le rang moyen.
   3) Résultats dans `docs/mesures.md` (date, données utilisées, score, requêtes ratées et pourquoi).
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   python3 scripts/mesure_recherche.py --url http://localhost:8000
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « mesure(M-02): <résumé> (#67) »
   - git push -u origin mesure/M-02-qualite-recherche
   - gh pr create --base main --title "mesure(M-02): Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)" avec le modèle de PR rempli et « Fixes #67 »
   - python3 scripts/kanban.py statut M-02 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin mesure/M-02-qualite-recherche`
2. `gh pr create --base main --title "mesure(M-02): Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)"`, avec « Fixes #67 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
