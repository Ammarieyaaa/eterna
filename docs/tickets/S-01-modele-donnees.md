---
id: S-01
ordre: 5
titre: Modèle de données, migrations et journal immuable
type: feat
domaine: Socle
labels: prototype, back, éthique
priorite: P0
branche: feat/S-01-modele-donnees
depend_de: CI-01
taille: L
maquette: 
figma: 
issue: 40
---

# [S-01] Modèle de données, migrations et journal immuable

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Socle | L (1 à 2 jours) | `feat/S-01-modele-donnees` |

**Dépend de** : CI-01 (Rendre la CI stricte : versions figées, lint, format et types)  
**Débloque** : S-02, P-01, D6

## Pourquoi

Toutes les fonctionnalités reposent sur ces tables. Deux règles éthiques se jouent ici, dans la base : une séquence sans accord n'est jamais visible (vue `sequences_visibles`) et le journal ne peut pas être modifié (déclencheur SQL et chaîne d'empreintes).

## Ce qu'il faut faire

1. `backend/app/core/db.py` : moteur SQLAlchemy 2 (psycopg), `SessionLocal`, dépendance FastAPI `get_db`.
2. `backend/app/models/` (un fichier par domaine, identifiants UUID, dates en UTC) :
   - `comptes.py` : `Utilisateur` (email unique, nom, rôle createur|archiveur|admin, organisation, telephone, mot_de_passe_hash, cree_le), `Session` (jeton_hash, utilisateur_id, expire_le) ;
   - `archives.py` : `Archive` (proprietaire, titre, annee, lieu, langues, description, cle_original, empreinte_sha256, duree_s, statut depose|en_preparation|a_verifier|publiee|bloquee, options_ia JSONB, droits_detenus, accord_personnes), `TachePreparation` (archive, etape, statut, progression, message) ;
   - `sequences.py` : `Sequence` (archive, numero, debut_s, fin_s, raison_coupure, titre, description, lieu, annee, mots_cles, validations par étape, prix_documentaire_millimes, statut brouillon|publiee|bloquee, motif_blocage, cle_apercu, cle_vignette), `Segment` (sequence, debut_s, fin_s, texte, langue, confiance, mots_incertains JSONB, vecteur `vector(768)`), `SousTitre` (sequence, langue, debut_s, fin_s, texte, a_verifier, relu), `AccordPersonne` (sequence, description, statut accord|manquant|refuse, cle_document) ;
   - `licences.py` : `Licence` (numero ETR-AAAA-NNNNN, sequence, createur, usage documentaire|education|reseaux, statut, prix, part_archiveur, part_eterna en millimes, debut, fin, territoire), `Paiement` (moyen, montant, simule), `DemandeEducation` (etablissement, statut_personne, projet, cle_justificatif, decision, motif_refus, decide_par, decide_le), `Favori`, `Facture` ;
   - `signalements.py` : `DemandeRetrait` (sequence, qui personne|proche|mandataire, moment, message, cle_piece_identite, statut a_decider|retiree|retablie, decide_par, decide_le), `Signalement` (sequence, type, message, statut) ;
   - `signatures.py` : `Attestation` (archive, signataire, nom_complet, texte_engagement, recapitulatif JSONB, empreinte_sha256, signe_le) ;
   - `journal.py` : `Journal` (id bigserial, horodatage, acteur, action, objet_type, objet_id, details JSONB, empreinte_precedente, empreinte).
3. Alembic : `backend/alembic.ini`, `backend/alembic/env.py` (lit `DATABASE_URL`), une première migration qui crée l'extension `vector`, toutes les tables, un index HNSW sur `segment.vecteur` (`vector_cosine_ops`) et la vue `sequences_visibles` : séquence `publiee`, archive `publiee`, aucune demande de retrait `a_decider` ou `retiree`, aucune personne filmée sans accord.
4. Journal immuable : dans la migration, une fonction plpgsql et un déclencheur `BEFORE UPDATE OR DELETE ON journal` qui lève une exception. `backend/app/services/journal.py` : `ecrire(db, acteur, action, objet, details)` calcule `empreinte = sha256(empreinte_precedente + contenu)` ; `verifier_chaine(db)` renvoie la première ligne incohérente.
5. Montants en millimes (entiers) : 90 DT = 90000. Jamais de float pour l'argent.
6. Le worker utilise les mêmes modèles : dans `docker-compose.yml`, passer le worker en `build: {context: ., dockerfile: worker/Dockerfile}` et copier `backend/app` dans son image (`PYTHONPATH=/srv/backend:/srv/worker`).
7. Mettre à jour `docs/architecture.md` (modèle de données réel, schéma mermaid des tables principales).

## Fichiers

- `backend/app/core/db.py` : connexion
- `backend/app/models/*.py` : tables
- `backend/alembic.ini` : configuration Alembic
- `backend/alembic/versions/0001_initial.py` : tables, vue, index, déclencheur
- `backend/app/services/journal.py` : écriture et vérification du journal
- `backend/tests/conftest.py` : base de test, une transaction par test
- `backend/tests/test_journal.py` : journal immuable
- `backend/tests/test_visibilite.py` : vue sequences_visibles
- `worker/Dockerfile` : copie des modèles
- `docker-compose.yml` : contexte du worker
- `docs/architecture.md` : modèle de données

## Règles éthiques concernées

- **Règle 1.** Droits inconnus = séquence bloquée : une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
- **Règle 10.** Une demande de retrait bloque la séquence immédiatement ; l'équipe décide ensuite et chaque décision est inscrite au journal.
- **Règle 12.** Le journal ne peut pas être modifié : on ajoute, on n'efface jamais.

## Critères d'acceptation

- [ ] `alembic upgrade head` puis `alembic downgrade base` puis `upgrade head` passent sur une base vide
- [ ] UPDATE et DELETE sur `journal` échouent avec une erreur claire
- [ ] `verifier_chaine` détecte une ligne dont le contenu ne correspond plus à l'empreinte
- [ ] Une séquence publiée mais sans accord, ou avec une demande de retrait, n'apparaît pas dans `sequences_visibles`
- [ ] Le worker importe `app.models` dans son conteneur
- [ ] Aucun montant stocké en float

## Tests et vérifications

- `test_journal.py` : UPDATE refusé, DELETE refusé, chaîne d'empreintes vérifiée
- `test_visibilite.py` : 4 cas (publiée avec accord → visible ; sans accord, retrait en cours, brouillon → invisible)

```bash
docker compose up -d db
cd backend && alembic upgrade head && alembic downgrade base && alembic upgrade head
cd backend && ruff check . && ruff format --check . && python -m pytest -q
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket S-01`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket S-01 d'Eterna : « Modèle de données, migrations et journal immuable » (issue #40).

1. Lis CLAUDE.md, puis docs/tickets/S-01-modele-donnees.md en entier.
2. Vérifie que ces tickets sont fermés : CI-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/S-01-modele-donnees
   python3 scripts/kanban.py statut S-01 "En cours"
4. Fais exactement ceci :
   1) `backend/app/core/db.py` : moteur SQLAlchemy 2 (psycopg), `SessionLocal`, dépendance FastAPI `get_db`.
   2) `backend/app/models/` (un fichier par domaine, identifiants UUID, dates en UTC) :
      - `comptes.py` : `Utilisateur` (email unique, nom, rôle createur|archiveur|admin, organisation, telephone, mot_de_passe_hash, cree_le), `Session` (jeton_hash, utilisateur_id, expire_le) ;
      - `archives.py` : `Archive` (proprietaire, titre, annee, lieu, langues, description, cle_original, empreinte_sha256, duree_s, statut depose|en_preparation|a_verifier|publiee|bloquee, options_ia JSONB, droits_detenus, accord_personnes), `TachePreparation` (archive, etape, statut, progression, message) ;
      - `sequences.py` : `Sequence` (archive, numero, debut_s, fin_s, raison_coupure, titre, description, lieu, annee, mots_cles, validations par étape, prix_documentaire_millimes, statut brouillon|publiee|bloquee, motif_blocage, cle_apercu, cle_vignette), `Segment` (sequence, debut_s, fin_s, texte, langue, confiance, mots_incertains JSONB, vecteur `vector(768)`), `SousTitre` (sequence, langue, debut_s, fin_s, texte, a_verifier, relu), `AccordPersonne` (sequence, description, statut accord|manquant|refuse, cle_document) ;
      - `licences.py` : `Licence` (numero ETR-AAAA-NNNNN, sequence, createur, usage documentaire|education|reseaux, statut, prix, part_archiveur, part_eterna en millimes, debut, fin, territoire), `Paiement` (moyen, montant, simule), `DemandeEducation` (etablissement, statut_personne, projet, cle_justificatif, decision, motif_refus, decide_par, decide_le), `Favori`, `Facture` ;
      - `signalements.py` : `DemandeRetrait` (sequence, qui personne|proche|mandataire, moment, message, cle_piece_identite, statut a_decider|retiree|retablie, decide_par, decide_le), `Signalement` (sequence, type, message, statut) ;
      - `signatures.py` : `Attestation` (archive, signataire, nom_complet, texte_engagement, recapitulatif JSONB, empreinte_sha256, signe_le) ;
      - `journal.py` : `Journal` (id bigserial, horodatage, acteur, action, objet_type, objet_id, details JSONB, empreinte_precedente, empreinte).
   3) Alembic : `backend/alembic.ini`, `backend/alembic/env.py` (lit `DATABASE_URL`), une première migration qui crée l'extension `vector`, toutes les tables, un index HNSW sur `segment.vecteur` (`vector_cosine_ops`) et la vue `sequences_visibles` : séquence `publiee`, archive `publiee`, aucune demande de retrait `a_decider` ou `retiree`, aucune personne filmée sans accord.
   4) Journal immuable : dans la migration, une fonction plpgsql et un déclencheur `BEFORE UPDATE OR DELETE ON journal` qui lève une exception. `backend/app/services/journal.py` : `ecrire(db, acteur, action, objet, details)` calcule `empreinte = sha256(empreinte_precedente + contenu)` ; `verifier_chaine(db)` renvoie la première ligne incohérente.
   5) Montants en millimes (entiers) : 90 DT = 90000. Jamais de float pour l'argent.
   6) Le worker utilise les mêmes modèles : dans `docker-compose.yml`, passer le worker en `build: {context: ., dockerfile: worker/Dockerfile}` et copier `backend/app` dans son image (`PYTHONPATH=/srv/backend:/srv/worker`).
   7) Mettre à jour `docs/architecture.md` (modèle de données réel, schéma mermaid des tables principales).
5. Contraintes : règles éthiques 1, 10, 12 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   docker compose up -d db
   cd backend && alembic upgrade head && alembic downgrade base && alembic upgrade head
   cd backend && ruff check . && ruff format --check . && python -m pytest -q
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(S-01): <résumé> (#40) »
   - git push -u origin feat/S-01-modele-donnees
   - gh pr create --base main --title "feat(S-01): Modèle de données, migrations et journal immuable" avec le modèle de PR rempli et « Fixes #40 »
   - python3 scripts/kanban.py statut S-01 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/S-01-modele-donnees`
2. `gh pr create --base main --title "feat(S-01): Modèle de données, migrations et journal immuable"`, avec « Fixes #40 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
