---
id: P-05
ordre: 18
titre: Pipeline · Prix proposés avec une formule transparente
type: feat
domaine: Pipeline IA
labels: prototype, ia, business
priorite: P0
branche: feat/P-05-prix-proposes
depend_de: P-03
taille: S
maquette: 
figma: 
issue: 53
---

# [P-05] Pipeline · Prix proposés avec une formule transparente

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | S (2 à 4 h) | `feat/P-05-prix-proposes` |

**Dépend de** : P-03 (Pipeline · Découpage en séquences et aperçus filigranés)  
**Débloque** : P-07, C9

## Pourquoi

L'archiveur fixe ses prix, mais une proposition argumentée l'aide (écran C9). Une formule lisible vaut mieux qu'une « boîte noire » : chaque prix est accompagné de sa raison.

## Ce qu'il faut faire

1. `worker/pipelines/prix.py` : `proposer_prix(sequence, contexte) -> PropositionPrix` : prix documentaire = base 60 DT, ajusté par la durée, l'époque (rareté) et le nombre de séquences proches déjà publiées ; arrondi au dinar ; fourchette (± 20 %) ; raison lisible (« 2 min 30, années 1970, peu de séquences proches »).
2. Réseaux sociaux = 45 % du prix documentaire (arrondi au dinar). Éducation et recherche = gratuit.
3. Enregistrer la proposition sur la séquence, marquée « proposé par l'IA » ; l'archiveur la valide ou la change (C9, ou le récapitulatif de C10 tant que C9 n'existe pas).
4. Montants en millimes.

## Fichiers

- `worker/pipelines/prix.py` : formule
- `worker/tests/test_prix.py` : tests

## Règles éthiques concernées

- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.
- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [x] Le prix réseaux sociaux vaut 45 % du documentaire
- [x] L'éducation est toujours gratuite
- [x] Chaque proposition a une fourchette et une raison
- [x] Aucun prix n'est publié sans validation de l'archiveur

## Tests et vérifications

- `test_prix.py` : bornes, 45 %, arrondis, éducation à 0, raison non vide

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-05`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-05 d'Eterna : « Prix proposés avec une formule transparente » (issue #53).

1. Lis CLAUDE.md, puis docs/tickets/P-05-prix-proposes.md en entier.
2. Vérifie que ces tickets sont fermés : P-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-05-prix-proposes
   python3 scripts/kanban.py statut P-05 "En cours"
4. Fais exactement ceci :
   1) `worker/pipelines/prix.py` : `proposer_prix(sequence, contexte) -> PropositionPrix` : prix documentaire = base 60 DT, ajusté par la durée, l'époque (rareté) et le nombre de séquences proches déjà publiées ; arrondi au dinar ; fourchette (± 20 %) ; raison lisible (« 2 min 30, années 1970, peu de séquences proches »).
   2) Réseaux sociaux = 45 % du prix documentaire (arrondi au dinar). Éducation et recherche = gratuit.
   3) Enregistrer la proposition sur la séquence, marquée « proposé par l'IA » ; l'archiveur la valide ou la change (C9, ou le récapitulatif de C10 tant que C9 n'existe pas).
   4) Montants en millimes.
5. Contraintes : règles éthiques 8, 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-05): <résumé> (#53) »
   - git push -u origin feat/P-05-prix-proposes
   - gh pr create --base main --title "feat(P-05): Prix proposés avec une formule transparente" avec le modèle de PR rempli et « Fixes #53 »
   - python3 scripts/kanban.py statut P-05 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-05-prix-proposes`
2. `gh pr create --base main --title "feat(P-05): Prix proposés avec une formule transparente"`, avec « Fixes #53 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
