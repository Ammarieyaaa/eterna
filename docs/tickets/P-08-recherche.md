---
id: P-08
ordre: 21
titre: Pipeline · Recherche par le sens avec « pourquoi ce résultat »
type: feat
domaine: API
labels: prototype, back, ia, éthique
priorite: P0
branche: feat/P-08-recherche
depend_de: P-06, P-07
taille: M
maquette: 
figma: 
issue: 56
---

# [P-08] Pipeline · Recherche par le sens avec « pourquoi ce résultat »

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | API | M (½ à 1 jour) | `feat/P-08-recherche` |

**Dépend de** : P-06 (Pipeline · Indexation : embeddings multilingues dans pgvector), P-07 (Pipeline · Vérification et signature de l'archiveur)  
**Débloque** : B1, B2, B3, P-09, M-02, P-11

## Pourquoi

C'est le cœur de la démo : une phrase en français retrouve la bonne séquence, avec la phrase trouvée et les mots en commun surlignés. Et une séquence bloquée n'apparaît jamais, nulle part.

## Ce qu'il faut faire

1. `backend/app/services/recherche.py` : vecteur de la requête (`vecteur_requete`), SQL pgvector sur `Segment` **joint à `sequences_visibles`** (jamais aux tables brutes), distance cosinus, regroupement par séquence en gardant le meilleur segment ; filtres usage autorisé, région, langue, époque (de, à) ; tri « les plus proches » ; pagination (20 par page).
2. « Pourquoi ce résultat » : la phrase du meilleur segment et les mots en commun avec la requête (minuscules, sans accents, sans mots vides français), renvoyés pour être mis en gras.
3. `GET /recherche?q=&usage=&region=&langue=&de=&a=&page=` (public) → `{id, titre, lieu, annee, langue, duree_s, phrase, mots_communs, prix_des, gratuit_education, accord_personnes, vignette}` (vignette = lien signé).
4. `GET /recherche/recentes?limite=3` pour « Ajoutées cette semaine » (B1).
5. `GET /sequences/{id}` (public, seulement si visible) : métadonnées, archiveur, transcription avec timecodes et la mention « vérifié par … », droits (ce qu'on peut faire, ce qu'on ne peut pas faire), aperçu filigrané (lien signé), langues des sous-titres, 5 séquences similaires visibles.
6. Limitation du débit sur `/recherche` : 30 requêtes par minute et par IP.

## Fichiers

- `backend/app/services/recherche.py` : requête vectorielle et explications
- `backend/app/api/recherche.py` : routes
- `backend/app/api/sequences.py` : fiche publique
- `backend/tests/test_recherche.py` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.
- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.

## Critères d'acceptation

- [ ] Une séquence bloquée, non signée ou avec une demande de retrait n'apparaît ni dans la recherche, ni dans la fiche, ni dans les similaires
- [ ] Les mots communs sont justes (accents et majuscules ignorés)
- [ ] Les filtres réduisent bien les résultats
- [ ] Requête vide → 422
- [ ] Temps de réponse < 1 s sur les données de démo

## Tests et vérifications

- `test_recherche.py` : invisibilité des séquences bloquées (3 cas), mots communs, filtres, requête vide, pagination
- Test d'intégration marqué `demo` (hors CI) : la requête « un archiviste qui explique pourquoi des recherches sont abandonnées » met la séquence du documentaliste en chef en premier

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-08`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-08 d'Eterna : « Recherche par le sens avec « pourquoi ce résultat » » (issue #56).

1. Lis CLAUDE.md, puis docs/tickets/P-08-recherche.md en entier.
2. Vérifie que ces tickets sont fermés : P-06, P-07. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-08-recherche
   python3 scripts/kanban.py statut P-08 "En cours"
4. Fais exactement ceci :
   1) `backend/app/services/recherche.py` : vecteur de la requête (`vecteur_requete`), SQL pgvector sur `Segment` **joint à `sequences_visibles`** (jamais aux tables brutes), distance cosinus, regroupement par séquence en gardant le meilleur segment ; filtres usage autorisé, région, langue, époque (de, à) ; tri « les plus proches » ; pagination (20 par page).
   2) « Pourquoi ce résultat » : la phrase du meilleur segment et les mots en commun avec la requête (minuscules, sans accents, sans mots vides français), renvoyés pour être mis en gras.
   3) `GET /recherche?q=&usage=&region=&langue=&de=&a=&page=` (public) → `{id, titre, lieu, annee, langue, duree_s, phrase, mots_communs, prix_des, gratuit_education, accord_personnes, vignette}` (vignette = lien signé).
   4) `GET /recherche/recentes?limite=3` pour « Ajoutées cette semaine » (B1).
   5) `GET /sequences/{id}` (public, seulement si visible) : métadonnées, archiveur, transcription avec timecodes et la mention « vérifié par … », droits (ce qu'on peut faire, ce qu'on ne peut pas faire), aperçu filigrané (lien signé), langues des sous-titres, 5 séquences similaires visibles.
   6) Limitation du débit sur `/recherche` : 30 requêtes par minute et par IP.
5. Contraintes : règles éthiques 1, 6, 10 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-08): <résumé> (#56) »
   - git push -u origin feat/P-08-recherche
   - gh pr create --base main --title "feat(P-08): Recherche par le sens avec « pourquoi ce résultat »" avec le modèle de PR rempli et « Fixes #56 »
   - python3 scripts/kanban.py statut P-08 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-08-recherche`
2. `gh pr create --base main --title "feat(P-08): Recherche par le sens avec « pourquoi ce résultat »"`, avec « Fixes #56 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
