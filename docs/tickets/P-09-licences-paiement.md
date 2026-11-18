---
id: P-09
ordre: 27
titre: Pipeline · Licences, paiement simulé et partage 70/30
type: feat
domaine: API
labels: prototype, back, business
priorite: P0
branche: feat/P-09-licences-paiement
depend_de: P-08
taille: M
maquette: 
figma: 
issue: 62
---

# [P-09] Pipeline · Licences, paiement simulé et partage 70/30

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | API | M (½ à 1 jour) | `feat/P-09-licences-paiement` |

**Dépend de** : P-08 (Pipeline · Recherche par le sens avec « pourquoi ce résultat »)  
**Débloque** : B4, P-10, P-13, B5, B8, B9, C12

## Pourquoi

Le modèle économique doit être visible et honnête : l'archiveur reçoit 70 %, Eterna garde 30 %, et le créateur voit le partage dans le récapitulatif. Le paiement est simulé pour la démo, et c'est écrit à l'écran.

## Ce qu'il faut faire

1. `backend/app/services/licences.py` : documentaire = prix fixé par l'archiveur (2 ans, monde entier) ; réseaux sociaux = 45 % (1 an) ; éducation et recherche = gratuit, sur justificatif. Partage 70 % archiveur et 30 % Eterna, calculé en millimes côté serveur.
2. `POST /licences/devis` {sequence_id, usage} → récapitulatif : usage, durée, territoire, total, part de l'archiveur, part d'Eterna, ce que comprend la licence.
3. `POST /licences` {sequence_id, usage, conditions_acceptees} → licence `en_attente_paiement` (ou `en_attente_justificatif` pour l'éducation).
4. `POST /licences/{id}/paiement` {moyen: carte|edinar|flouci|paypal} → paiement **simulé** : aucune donnée de carte n'est envoyée ni gardée (l'API refuse un champ numéro de carte) ; licence `payee`, numéro `ETR-2026-NNNNN`, facture `F-2026-NNNN`, journal.
5. `POST /licences/education` (multipart : établissement, statut, cours ou projet, justificatif PDF/JPG/PNG ≤ 10 Mo) → `DemandeEducation` en attente (décision dans D2).
6. `GET /licences`, `GET /licences/{id}`, attestation de licence et facture en PDF (reportlab), `GET /licences/{id}/attestation.pdf` et `/facture.pdf`.

## Fichiers

- `backend/app/services/licences.py` : prix et partage
- `backend/app/api/licences.py` : routes
- `backend/app/services/pdf.py` : attestation et facture
- `backend/tests/test_licences.py` : tests

## Règles éthiques concernées

- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.

## Critères d'acceptation

- [x] 90 DT → 63 DT pour l'archiveur et 27 DT pour Eterna
- [x] Réseaux sociaux à 45 %, éducation à 0 et en attente du justificatif
- [x] Une séquence non visible → 404
- [x] Payer la licence d'un autre → 403
- [x] Aucune donnée de carte n'est acceptée par l'API
- [x] Chaque paiement est inscrit au journal

## Tests et vérifications

- `test_licences.py` : calcul 70/30 en millimes, 45 %, éducation, visibilité, propriété, refus des données de carte, journal

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-09`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-09 d'Eterna : « Licences, paiement simulé et partage 70/30 » (issue #62).

1. Lis CLAUDE.md, puis docs/tickets/P-09-licences-paiement.md en entier.
2. Vérifie que ces tickets sont fermés : P-08. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-09-licences-paiement
   python3 scripts/kanban.py statut P-09 "En cours"
4. Fais exactement ceci :
   1) `backend/app/services/licences.py` : documentaire = prix fixé par l'archiveur (2 ans, monde entier) ; réseaux sociaux = 45 % (1 an) ; éducation et recherche = gratuit, sur justificatif. Partage 70 % archiveur et 30 % Eterna, calculé en millimes côté serveur.
   2) `POST /licences/devis` {sequence_id, usage} → récapitulatif : usage, durée, territoire, total, part de l'archiveur, part d'Eterna, ce que comprend la licence.
   3) `POST /licences` {sequence_id, usage, conditions_acceptees} → licence `en_attente_paiement` (ou `en_attente_justificatif` pour l'éducation).
   4) `POST /licences/{id}/paiement` {moyen: carte|edinar|flouci|paypal} → paiement **simulé** : aucune donnée de carte n'est envoyée ni gardée (l'API refuse un champ numéro de carte) ; licence `payee`, numéro `ETR-2026-NNNNN`, facture `F-2026-NNNN`, journal.
   5) `POST /licences/education` (multipart : établissement, statut, cours ou projet, justificatif PDF/JPG/PNG ≤ 10 Mo) → `DemandeEducation` en attente (décision dans D2).
   6) `GET /licences`, `GET /licences/{id}`, attestation de licence et facture en PDF (reportlab), `GET /licences/{id}/attestation.pdf` et `/facture.pdf`.
5. Contraintes : règles éthiques 11 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-09): <résumé> (#62) »
   - git push -u origin feat/P-09-licences-paiement
   - gh pr create --base main --title "feat(P-09): Licences, paiement simulé et partage 70/30" avec le modèle de PR rempli et « Fixes #62 »
   - python3 scripts/kanban.py statut P-09 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-09-licences-paiement`
2. `gh pr create --base main --title "feat(P-09): Licences, paiement simulé et partage 70/30"`, avec « Fixes #62 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
