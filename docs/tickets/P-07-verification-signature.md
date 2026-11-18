---
id: P-07
ordre: 20
titre: Pipeline · Vérification et signature de l'archiveur
type: feat
domaine: API
labels: prototype, back, éthique
priorite: P0
branche: feat/P-07-verification-signature
depend_de: P-03, P-04, P-05, S-02
taille: M
maquette: 
figma: 
issue: 55
---

# [P-07] Pipeline · Vérification et signature de l'archiveur

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | API | M (½ à 1 jour) | `feat/P-07-verification-signature` |

**Dépend de** : P-03 (Pipeline · Découpage en séquences et aperçus filigranés), P-04 (Pipeline · Sous-titres traduits en local et signalés « à vérifier »), P-05 (Pipeline · Prix proposés avec une formule transparente), S-02 (Comptes, sessions et rôles (créateur, archiveur, admin))  
**Débloque** : P-08, C7, C10, C5, C6, C8, C9

## Pourquoi

C'est la phrase signature : « L'IA prépare, l'humain décide ». Rien n'est publié sans la signature de l'archiveur, qui engage sa responsabilité. Cette règle doit être impossible à contourner dans l'API.

## Ce qu'il faut faire

1. Routes archiveur (propriétaire seulement) : `GET /archives/{id}/sequences` ; `PATCH /sequences/{id}` (titre, description, lieu, année, mots-clés, prix, cases « validé ») ; fusion, recoupe et suppression de séquences (C5) ; `GET` et `PATCH /sequences/{id}/sous-titres` (lignes corrigées, `relu = true`) ; `PATCH /sequences/{id}/accords` (C8).
2. `GET /archives/{id}/verification` : l'état de chaque étape (séquences, titres si demandés, sous-titres si demandés, droits et accords, prix) pour le fil d'étapes de l'interface.
3. Une étape est validée sur son écran (C5 à C9) ou, tant que cet écran n'existe pas, par la case correspondante du récapitulatif de C10. La signature est refusée (409) tant qu'une étape n'est pas validée.
4. Code de signature : `POST /archives/{id}/signature/code` envoie un code à 6 chiffres (10 min, 5 essais). En `MODE_DEMO`, aucun SMS n'est envoyé : le code est renvoyé dans la réponse et l'interface affiche « Mode démo : code simulé ».
5. `POST /archives/{id}/signature` {certifie, nom_complet, code} : crée l'`Attestation` (texte d'engagement exact de la maquette C10, récapitulatif, empreinte SHA-256 du récapitulatif), passe les séquences validées en `publiee`, celles sans accord en `bloquee` (motif « accord manquant »), l'archive en `publiee`, et écrit au journal.
6. Aucune autre route ne peut passer une séquence en `publiee`.

## Fichiers

- `backend/app/api/sequences.py` : routes de vérification
- `backend/app/api/archives.py` : verification, signature
- `backend/app/services/signature.py` : code, attestation, publication
- `backend/tests/test_signature.py` : tests

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 6.** Toute transcription est « non relue » tant que l'archiveur ne l'a pas validée.
- **Règle 8.** L'archiveur choisit ce que fait l'IA au dépôt, puis valide tout.
- **Règle 9.** Rien n'est publié sans la signature de l'archiveur (case, nom, code) ; la signature crée une attestation datée, inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Signature refusée tant que les sous-titres demandés ne sont pas relus
- [ ] Mauvais code → 400, code expiré → 400, 6ᵉ essai → 429
- [ ] Après signature : séquences validées publiées, séquences sans accord bloquées
- [ ] Attestation et ligne de journal créées, empreinte vérifiable
- [ ] Un autre archiveur reçoit 404
- [ ] Aucune route PATCH ne peut publier une séquence

## Tests et vérifications

- `test_signature.py` : étapes manquantes, code, publication, blocage, attestation, journal, propriété ; un test parcourt toutes les routes pour vérifier qu'aucune ne publie sans signature

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-07`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-07 d'Eterna : « Vérification et signature de l'archiveur » (issue #55).

1. Lis CLAUDE.md, puis docs/tickets/P-07-verification-signature.md en entier.
2. Vérifie que ces tickets sont fermés : P-03, P-04, P-05, S-02. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-07-verification-signature
   python3 scripts/kanban.py statut P-07 "En cours"
4. Fais exactement ceci :
   1) Routes archiveur (propriétaire seulement) : `GET /archives/{id}/sequences` ; `PATCH /sequences/{id}` (titre, description, lieu, année, mots-clés, prix, cases « validé ») ; fusion, recoupe et suppression de séquences (C5) ; `GET` et `PATCH /sequences/{id}/sous-titres` (lignes corrigées, `relu = true`) ; `PATCH /sequences/{id}/accords` (C8).
   2) `GET /archives/{id}/verification` : l'état de chaque étape (séquences, titres si demandés, sous-titres si demandés, droits et accords, prix) pour le fil d'étapes de l'interface.
   3) Une étape est validée sur son écran (C5 à C9) ou, tant que cet écran n'existe pas, par la case correspondante du récapitulatif de C10. La signature est refusée (409) tant qu'une étape n'est pas validée.
   4) Code de signature : `POST /archives/{id}/signature/code` envoie un code à 6 chiffres (10 min, 5 essais). En `MODE_DEMO`, aucun SMS n'est envoyé : le code est renvoyé dans la réponse et l'interface affiche « Mode démo : code simulé ».
   5) `POST /archives/{id}/signature` {certifie, nom_complet, code} : crée l'`Attestation` (texte d'engagement exact de la maquette C10, récapitulatif, empreinte SHA-256 du récapitulatif), passe les séquences validées en `publiee`, celles sans accord en `bloquee` (motif « accord manquant »), l'archive en `publiee`, et écrit au journal.
   6) Aucune autre route ne peut passer une séquence en `publiee`.
5. Contraintes : règles éthiques 1, 6, 8, 9, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-07): <résumé> (#55) »
   - git push -u origin feat/P-07-verification-signature
   - gh pr create --base main --title "feat(P-07): Vérification et signature de l'archiveur" avec le modèle de PR rempli et « Fixes #55 »
   - python3 scripts/kanban.py statut P-07 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-07-verification-signature`
2. `gh pr create --base main --title "feat(P-07): Vérification et signature de l'archiveur"`, avec « Fixes #55 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
