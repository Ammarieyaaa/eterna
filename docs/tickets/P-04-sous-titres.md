---
id: P-04
ordre: 17
titre: Pipeline · Sous-titres traduits en local et signalés « à vérifier »
type: feat
domaine: Pipeline IA
labels: prototype, ia, langues
priorite: P0
branche: feat/P-04-sous-titres
depend_de: P-03
taille: M
maquette: 
figma: 
issue: 52
---

# [P-04] Pipeline · Sous-titres traduits en local et signalés « à vérifier »

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | M (½ à 1 jour) | `feat/P-04-sous-titres` |

**Dépend de** : P-03 (Pipeline · Découpage en séquences et aperçus filigranés)  
**Débloque** : P-07

## Pourquoi

Les sous-titres rendent une archive en derja utilisable par toute la francophonie, sans voix clonée. La traduction tourne en local, et chaque ligne douteuse est signalée pour l'archiveur (écran C7).

## Ce qu'il faut faire

1. `worker/pipelines/sous_titres.py` : seulement si l'archiveur a coché « Créer les sous-titres », pour les langues choisies au dépôt.
2. Si la langue parlée est la langue cible, le sous-titre reprend la transcription. Sinon, traduction locale avec NLLB-200 distillé 600M via CTranslate2 (codes `aeb_Arab` derja, `arb_Arab` arabe, `fra_Latn`, `eng_Latn`, `spa_Latn`…). Aucun service externe.
3. Lignes lisibles : 42 caractères maximum par ligne, 2 lignes maximum, au moins 1 s à l'écran.
4. Une ligne est marquée `a_verifier` si son segment source contient des mots incertains (C7 les montre en orange).
5. Enregistrer les `SousTitre` (`relu = false`) ; `exporter_srt(sequence_id, langue)` et `exporter_vtt(...)`.

## Fichiers

- `worker/pipelines/sous_titres.py` : traduction et mise en forme
- `worker/tests/test_sous_titres.py` : tests avec traducteur simulé

## Règles éthiques concernées

- **Règle 3.** Aucune voix clonée sans l'accord de la personne ; sous-titres par défaut.
- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.

## Critères d'acceptation

- [ ] Aucun sous-titre produit si l'option n'est pas cochée
- [ ] Lignes ≤ 42 caractères, 2 lignes maximum
- [ ] SRT valide (`00:00:01,000 --> 00:00:03,500`)
- [ ] Les lignes issues de mots incertains sont marquées `a_verifier`
- [ ] Tous les sous-titres sont créés avec `relu = false`

## Tests et vérifications

- `test_sous_titres.py` : découpage des lignes, format SRT, langue identique sans traduction, propagation des mots incertains

```bash
ruff check worker && ruff format --check worker
PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-04`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-04 d'Eterna : « Sous-titres traduits en local et signalés « à vérifier » » (issue #52).

1. Lis CLAUDE.md, puis docs/tickets/P-04-sous-titres.md en entier.
2. Vérifie que ces tickets sont fermés : P-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-04-sous-titres
   python3 scripts/kanban.py statut P-04 "En cours"
4. Fais exactement ceci :
   1) `worker/pipelines/sous_titres.py` : seulement si l'archiveur a coché « Créer les sous-titres », pour les langues choisies au dépôt.
   2) Si la langue parlée est la langue cible, le sous-titre reprend la transcription. Sinon, traduction locale avec NLLB-200 distillé 600M via CTranslate2 (codes `aeb_Arab` derja, `arb_Arab` arabe, `fra_Latn`, `eng_Latn`, `spa_Latn`…). Aucun service externe.
   3) Lignes lisibles : 42 caractères maximum par ligne, 2 lignes maximum, au moins 1 s à l'écran.
   4) Une ligne est marquée `a_verifier` si son segment source contient des mots incertains (C7 les montre en orange).
   5) Enregistrer les `SousTitre` (`relu = false`) ; `exporter_srt(sequence_id, langue)` et `exporter_vtt(...)`.
5. Contraintes : règles éthiques 3, 5, 6 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   ruff check worker && ruff format --check worker
   PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-04): <résumé> (#52) »
   - git push -u origin feat/P-04-sous-titres
   - gh pr create --base main --title "feat(P-04): Sous-titres traduits en local et signalés « à vérifier »" avec le modèle de PR rempli et « Fixes #52 »
   - python3 scripts/kanban.py statut P-04 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-04-sous-titres`
2. `gh pr create --base main --title "feat(P-04): Sous-titres traduits en local et signalés « à vérifier »"`, avec « Fixes #52 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
