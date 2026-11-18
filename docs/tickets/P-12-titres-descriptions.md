---
id: P-12
ordre: 37
titre: Pipeline · Titres et descriptions proposés par un modèle local
type: feat
domaine: Pipeline IA
labels: prototype, ia
priorite: P1
branche: feat/P-12-titres-descriptions
depend_de: P-03
taille: M
maquette: 
figma: 
issue: 72
---

# [P-12] Pipeline · Titres et descriptions proposés par un modèle local

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Pipeline IA | M (½ à 1 jour) | `feat/P-12-titres-descriptions` |

**Dépend de** : P-03 (Pipeline · Découpage en séquences et aperçus filigranés)  
**Débloque** : C6

## Pourquoi

Titrer et décrire des dizaines de séquences prend des heures. Un modèle local propose, l'archiveur corrige (écran C6). Le modèle ne doit rien inventer : seulement ce qui est dit dans la séquence.

## Ce qu'il faut faire

1. Service `ollama` dans `docker-compose.yml` (image `ollama/ollama`, volume, aucun port public) ; modèle léger multilingue (par exemple `qwen2.5:3b-instruct`) tiré au premier lancement. `OLLAMA_URL` existe déjà dans `.env.example`.
2. `worker/pipelines/fiches.py` : pour chaque séquence, à partir de sa transcription : titre (≤ 60 caractères), description (2 phrases), 5 mots-clés. Le prompt interdit d'inventer ; le lieu et l'année viennent du formulaire de dépôt et ne sont jamais changés par le modèle. Réponse en JSON validé ; si elle est invalide, la séquence garde « À compléter ».
3. Tout est marqué « Proposé par l'IA » jusqu'à la validation en C6.

## Fichiers

- `worker/pipelines/fiches.py` : propositions
- `docker-compose.yml` : service ollama
- `worker/tests/test_fiches.py` : tests avec modèle simulé

## Règles éthiques concernées

- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.
- **Règle 7.** Le contexte est sourcé, jamais inventé.
- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.

## Critères d'acceptation

- [ ] Aucune donnée ne sort de la machine
- [ ] Lieu et année jamais modifiés par le modèle
- [ ] Réponse invalide → « À compléter », pas d'erreur
- [ ] Seulement si l'archiveur a coché l'option

## Tests et vérifications

- `test_fiches.py` : JSON valide, JSON invalide, lieu et année préservés

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-12`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-12 d'Eterna : « Titres et descriptions proposés par un modèle local » (issue #72).

1. Lis CLAUDE.md, puis docs/tickets/P-12-titres-descriptions.md en entier.
2. Vérifie que ces tickets sont fermés : P-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-12-titres-descriptions
   python3 scripts/kanban.py statut P-12 "En cours"
4. Fais exactement ceci :
   1) Service `ollama` dans `docker-compose.yml` (image `ollama/ollama`, volume, aucun port public) ; modèle léger multilingue (par exemple `qwen2.5:3b-instruct`) tiré au premier lancement. `OLLAMA_URL` existe déjà dans `.env.example`.
   2) `worker/pipelines/fiches.py` : pour chaque séquence, à partir de sa transcription : titre (≤ 60 caractères), description (2 phrases), 5 mots-clés. Le prompt interdit d'inventer ; le lieu et l'année viennent du formulaire de dépôt et ne sont jamais changés par le modèle. Réponse en JSON validé ; si elle est invalide, la séquence garde « À compléter ».
   3) Tout est marqué « Proposé par l'IA » jusqu'à la validation en C6.
5. Contraintes : règles éthiques 5, 7, 8 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-12): <résumé> (#72) »
   - git push -u origin feat/P-12-titres-descriptions
   - gh pr create --base main --title "feat(P-12): Titres et descriptions proposés par un modèle local" avec le modèle de PR rempli et « Fixes #72 »
   - python3 scripts/kanban.py statut P-12 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-12-titres-descriptions`
2. `gh pr create --base main --title "feat(P-12): Titres et descriptions proposés par un modèle local"`, avec « Fixes #72 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
