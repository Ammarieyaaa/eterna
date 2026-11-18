---
id: S-02
ordre: 9
titre: Comptes, sessions et rôles (créateur, archiveur, admin)
type: feat
domaine: API
labels: prototype, back
priorite: P0
branche: feat/S-02-comptes-roles
depend_de: S-01
taille: M
maquette: 
figma: 
issue: 44
---

# [S-02] Comptes, sessions et rôles (créateur, archiveur, admin)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | API | M (½ à 1 jour) | `feat/S-02-comptes-roles` |

**Dépend de** : S-01 (Modèle de données, migrations et journal immuable)  
**Débloque** : P-01, A1, P-07, A2, A4, B10, C13

## Pourquoi

Les trois espaces du site ne montrent pas la même chose. Chaque route doit vérifier le rôle et la propriété de la ressource (un archiveur ne voit jamais les archives d'un autre). La démo enchaîne un archiveur puis une créatrice : il faut des comptes de démo.

## Ce qu'il faut faire

1. `backend/app/core/security.py` : hachage Argon2 (argon2-cffi) ; jeton de session aléatoire (`secrets.token_urlsafe(32)`) stocké haché (SHA-256) dans `Session` ; cookie `eterna_session` HttpOnly, SameSite=Lax, Secure si `COOKIE_SECURE=true` ; 7 jours si « Rester connecté », sinon cookie de session.
2. Dépendances FastAPI : `utilisateur_courant`, `exiger_role(*roles)`, `proprietaire_de(archive)`.
3. `backend/app/api/comptes.py` : `POST /comptes/inscription` (profil createur ou archiveur ; conditions obligatoires, sinon 422 ; pour l'archiveur, organisation, téléphone et la case « je garantis détenir les droits »), `POST /comptes/connexion`, `POST /comptes/deconnexion`, `GET /comptes/moi`, `PATCH /comptes/moi`. Pas d'inscription publique pour le rôle admin.
4. Limitation du débit (slowapi) : 5 tentatives de connexion par minute et par adresse IP.
5. Brancher tous les routeurs dans `backend/app/main.py` (archives, sequences, recherche, licences, comptes) et ajouter `cookie_secure`, `mode_demo` dans `core/config.py`.
6. `backend/app/seed.py` (`python -m app.seed`) : crée les comptes de démo Nadia Benali (créatrice), Amel Haddad du Fonds Mémoire du Sud (archiveuse), Ines (équipe Eterna, admin). Mots de passe lus dans la variable `DEMO_MOT_DE_PASSE`, jamais écrits dans le code.
7. Journal : inscription, connexion de l'équipe, déconnexion.
8. Mettre à jour `docs/securite.md` (lignes Argon2, sessions, rôles, limitation du débit → Fait).

## Fichiers

- `backend/app/core/security.py` : mots de passe, sessions, rôles
- `backend/app/api/comptes.py` : routes
- `backend/app/schemas/comptes.py` : schémas Pydantic
- `backend/app/seed.py` : comptes de démo
- `backend/app/main.py` : routeurs
- `backend/tests/test_comptes.py` : tests
- `docs/securite.md` : état des mesures

## Règles éthiques concernées

- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] Inscription sans conditions acceptées → 422
- [ ] Aucun mot de passe en clair en base ni dans les journaux
- [ ] Le cookie est HttpOnly, SameSite=Lax, et Secure en production
- [ ] Un créateur reçoit 403 sur une route archiveur
- [ ] Un archiveur reçoit 404 sur l'archive d'un autre
- [ ] La 6ᵉ tentative de connexion en une minute → 429
- [ ] `python -m app.seed` crée les 3 comptes sans mot de passe dans le code

## Tests et vérifications

- `test_comptes.py` : inscription, connexion, déconnexion, rôle refusé, propriété refusée, limitation du débit

```bash
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket S-02`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket S-02 d'Eterna : « Comptes, sessions et rôles (créateur, archiveur, admin) » (issue #44).

1. Lis CLAUDE.md, puis docs/tickets/S-02-comptes-roles.md en entier.
2. Vérifie que ces tickets sont fermés : S-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/S-02-comptes-roles
   python3 scripts/kanban.py statut S-02 "En cours"
4. Fais exactement ceci :
   1) `backend/app/core/security.py` : hachage Argon2 (argon2-cffi) ; jeton de session aléatoire (`secrets.token_urlsafe(32)`) stocké haché (SHA-256) dans `Session` ; cookie `eterna_session` HttpOnly, SameSite=Lax, Secure si `COOKIE_SECURE=true` ; 7 jours si « Rester connecté », sinon cookie de session.
   2) Dépendances FastAPI : `utilisateur_courant`, `exiger_role(*roles)`, `proprietaire_de(archive)`.
   3) `backend/app/api/comptes.py` : `POST /comptes/inscription` (profil createur ou archiveur ; conditions obligatoires, sinon 422 ; pour l'archiveur, organisation, téléphone et la case « je garantis détenir les droits »), `POST /comptes/connexion`, `POST /comptes/deconnexion`, `GET /comptes/moi`, `PATCH /comptes/moi`. Pas d'inscription publique pour le rôle admin.
   4) Limitation du débit (slowapi) : 5 tentatives de connexion par minute et par adresse IP.
   5) Brancher tous les routeurs dans `backend/app/main.py` (archives, sequences, recherche, licences, comptes) et ajouter `cookie_secure`, `mode_demo` dans `core/config.py`.
   6) `backend/app/seed.py` (`python -m app.seed`) : crée les comptes de démo Nadia Benali (créatrice), Amel Haddad du Fonds Mémoire du Sud (archiveuse), Ines (équipe Eterna, admin). Mots de passe lus dans la variable `DEMO_MOT_DE_PASSE`, jamais écrits dans le code.
   7) Journal : inscription, connexion de l'équipe, déconnexion.
   8) Mettre à jour `docs/securite.md` (lignes Argon2, sessions, rôles, limitation du débit → Fait).
5. Contraintes : règles éthiques 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(S-02): <résumé> (#44) »
   - git push -u origin feat/S-02-comptes-roles
   - gh pr create --base main --title "feat(S-02): Comptes, sessions et rôles (créateur, archiveur, admin)" avec le modèle de PR rempli et « Fixes #44 »
   - python3 scripts/kanban.py statut S-02 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/S-02-comptes-roles`
2. `gh pr create --base main --title "feat(S-02): Comptes, sessions et rôles (créateur, archiveur, admin)"`, avec « Fixes #44 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
