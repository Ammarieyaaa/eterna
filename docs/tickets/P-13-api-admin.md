---
id: P-13
ordre: 38
titre: API de l'espace admin (équipe Eterna)
type: feat
domaine: Admin
labels: prototype, back, admin
priorite: P1
branche: feat/P-13-api-admin
depend_de: P-09, P-11
taille: M
maquette: 
figma: 
issue: 73
---

# [P-13] API de l'espace admin (équipe Eterna)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Admin | M (½ à 1 jour) | `feat/P-13-api-admin` |

**Dépend de** : P-09 (Pipeline · Licences, paiement simulé et partage 70/30), P-11 (Pipeline · Demandes de retrait et signalements)  
**Débloque** : D2, D4, D1, D3, D5, D6

## Pourquoi

L'équipe vérifie les justificatifs éducation, les nouveaux archiveurs et les demandes de retrait, et suit les finances. Chaque décision est inscrite au journal, qui ne peut pas être modifié.

## Ce qu'il faut faire

1. Routeur `backend/app/api/admin.py` (rôle admin) :
   - `GET /admin/resume` : chiffres du mois (dont la part Eterna), ce qui attend une décision, dernières activités (D1) ;
   - `GET /admin/education`, `GET /admin/education/{id}` (lien signé vers le justificatif), `POST /admin/education/{id}/decision` {accepter|refuser, motif} → e-mail simulé, licence visible dans Mon espace (D2) ;
   - `GET /admin/archiveurs`, `POST /admin/archiveurs/{id}/decision` (D3) ;
   - `GET /admin/signalements`, `POST /admin/signalements/{id}/decision` {retirer|retablir} : retirer → licences remboursées ; rétablir → accord signé trouvé (D4) ;
   - `GET /admin/finances` : licences payantes, parts 70/30, virements du 1er du mois, remboursements (D5) ;
   - `GET /admin/journal` : lecture paginée, filtres, export CSV, résultat de `verifier_chaine` (D6).
2. Toute décision écrit au journal (qui, quand, quoi, motif).

## Fichiers

- `backend/app/api/admin.py` : routes admin
- `backend/tests/test_admin.py` : tests

## Règles éthiques concernées

- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.
- **Règle 11.** Commission transparente : 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Un non-admin reçoit 403 sur toutes les routes /admin
- [ ] Chaque décision crée une ligne de journal
- [ ] Refuser une demande éducation exige un motif
- [ ] Retirer une séquence rembourse les licences en cours

## Tests et vérifications

- `test_admin.py` : rôle, décisions, journal, remboursement

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket P-13`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket P-13 d'Eterna : « API de l'espace admin (équipe Eterna) » (issue #73).

1. Lis CLAUDE.md, puis docs/tickets/P-13-api-admin.md en entier.
2. Vérifie que ces tickets sont fermés : P-09, P-11. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/P-13-api-admin
   python3 scripts/kanban.py statut P-13 "En cours"
4. Fais exactement ceci :
   1) Routeur `backend/app/api/admin.py` (rôle admin) :
      - `GET /admin/resume` : chiffres du mois (dont la part Eterna), ce qui attend une décision, dernières activités (D1) ;
      - `GET /admin/education`, `GET /admin/education/{id}` (lien signé vers le justificatif), `POST /admin/education/{id}/decision` {accepter|refuser, motif} → e-mail simulé, licence visible dans Mon espace (D2) ;
      - `GET /admin/archiveurs`, `POST /admin/archiveurs/{id}/decision` (D3) ;
      - `GET /admin/signalements`, `POST /admin/signalements/{id}/decision` {retirer|retablir} : retirer → licences remboursées ; rétablir → accord signé trouvé (D4) ;
      - `GET /admin/finances` : licences payantes, parts 70/30, virements du 1er du mois, remboursements (D5) ;
      - `GET /admin/journal` : lecture paginée, filtres, export CSV, résultat de `verifier_chaine` (D6).
   2) Toute décision écrit au journal (qui, quand, quoi, motif).
5. Contraintes : règles éthiques 10, 11, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(P-13): <résumé> (#73) »
   - git push -u origin feat/P-13-api-admin
   - gh pr create --base main --title "feat(P-13): API de l'espace admin (équipe Eterna)" avec le modèle de PR rempli et « Fixes #73 »
   - python3 scripts/kanban.py statut P-13 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/P-13-api-admin`
2. `gh pr create --base main --title "feat(P-13): API de l'espace admin (équipe Eterna)"`, avec « Fixes #73 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
