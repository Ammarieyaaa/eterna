# Tickets d'Eterna

62 tickets : **33 pour la demi-finale (P0)**, 22 pour la finale (P1), 7 en perspective.
Chaque fichier de ce dossier est un ticket complet : pourquoi, ce qu'il faut faire, les fichiers, les règles éthiques, les critères d'acceptation, les tests, **le nom de la branche** et **le prompt à donner à Claude Code**.
Les écrans renvoient à leur maquette, `docs/maquettes/<ID>.jpg`, qui est la référence visuelle.

## Démarrer (une seule fois)

1. Copier le contenu de ce dossier à la racine du dépôt `eterna` (il complète l'existant ; `CLAUDE.md` remplace l'ancien s'il y en a un).
2. Se connecter à GitHub avec les droits du tableau : `gh auth login`, puis `gh auth refresh -s project`.
3. Relancer Claude Code dans le dépôt (pour qu'il voie les nouvelles commandes), puis taper **`/creer-tickets`**.
   Il vérifie les fichiers, montre la liste, attend ton accord, puis crée les labels, les 2 milestones, les 62 issues et le projet **« Eterna »** (tableau Kanban) avec les champs Status, Priorité, Domaine et Branche.
4. Dans le projet sur GitHub, à la main (l'API ne le permet pas) :
   - passer la vue en **Board**, groupée par Status ;
   - menu « … » → **Workflows** : « Item closed » et « Pull request merged » → **Fait**.
5. Prendre le ticket **CI-00** : il met tout ce dossier sur `main`, avec les numéros d'issue que le script a écrits dans les fichiers.

Sans Claude Code, la même chose en ligne de commande :

```bash
python3 scripts/kanban.py verifier          # contrôle les fichiers
python3 scripts/kanban.py creer --dry-run   # montre ce qui sera créé
python3 scripts/kanban.py creer             # crée tout (5 à 10 minutes, relançable sans doublon)
```

## Le tableau Kanban

Colonnes : **À faire → En cours → En revue → Fait**, plus **Perspective** pour l'après-hackathon.
Une fois le ticket CI-04 fait, les cartes bougent toutes seules :

| Ce que tu fais | La carte passe en |
|---|---|
| tu pousses la branche du ticket (`feat/B2-resultats`) | En cours |
| tu ouvres la PR | En revue |
| la PR est fusionnée | Fait (et l'issue se ferme grâce à « Fixes #N ») |

À la main : `python3 scripts/kanban.py statut B2 "En cours"`.
Quels tickets sont prêts (toutes leurs dépendances fermées) : `python3 scripts/kanban.py prets`.

## Travailler sur un ticket

Dans Claude Code : **`/ticket B2`**. Il lit le ticket et la maquette, vérifie les dépendances, crée la branche, déplace la carte, fait le travail, lance les tests, ouvre la PR. Il ne fusionne jamais : un autre membre relit.

- **Branche** : `<type>/<ID>-<nom-court>`, toujours celle écrite dans le ticket (`feat/B2-resultats`, `ci/CI-01-ci-stricte`).
- **Commits** : `<type>(<ID>): <résumé> (#<issue>)`, par exemple `feat(B2): filtres dans l'URL (#24)`.
- **PR** : modèle rempli, « Fixes #<issue> », capture d'écran à côté de la maquette pour un écran.
- **Fusion** : CI verte et une relecture (ticket CI-02), en « squash » : un commit par ticket sur main.

## Répartition proposée pour la demi-finale

Cinq pistes en parallèle, une par personne. Chaque piste suit l'ordre de ses tickets.

- **Piste 1 · CI/CD et déploiement** : CI-00 → CI-01 → CI-04 → CI-02 → CD-01 → CI-03 → CD-02 → CD-03
- **Piste 2 · Données et API** : S-01 → S-02 → P-01 → P-07 → P-08 → P-09
- **Piste 3 · IA (worker) et mesures** : P-02 → P-03 → P-04 → P-05 → P-06 → M-01 → M-03
- **Piste 4 · Interface créateur** : S-03 → A1 → B1 → B2 → B3 → B4 → B6
- **Piste 5 · Interface archiveur** : C3 → C4 → C7 → C10 → M-02

Si le temps manque, le chemin minimal de la démo est : CI-00, CI-01, S-01, S-02, P-01 → P-08, C3, C7, C10, B1, B2, B3, B4, B6.
Tailles : S = 2 à 4 h, M = ½ à 1 jour, L = 1 à 2 jours, avec Claude Code.

## Tous les tickets, dans l'ordre

### P0 · Demi-finale (21 nov.)

| # | Ticket | Domaine | Taille | Dépend de | Branche |
|---|---|---|---|---|---|
| 1 | [CI-00 · Installer les outils du projet : CI/CD, tickets, maquettes, kanban](CI-00-outils-projet.md) | CI/CD | S | — | `chore/CI-00-outils-projet` |
| 2 | [CI-01 · Rendre la CI stricte : versions figées, lint, format et types](CI-01-ci-stricte.md) | CI/CD | M | CI-00 | `ci/CI-01-ci-stricte` |
| 3 | [CI-04 · Automatiser le kanban : les cartes bougent toutes seules](CI-04-kanban-automatique.md) | CI/CD | S | CI-00 | `ci/CI-04-kanban-automatique` |
| 4 | [CI-02 · Protéger main : PR obligatoire, CI verte et relecture](CI-02-protection-main.md) | CI/CD | S | CI-01 | `ci/CI-02-protection-main` |
| 5 | [S-01 · Modèle de données, migrations et journal immuable](S-01-modele-donnees.md) | Socle | L | CI-01 | `feat/S-01-modele-donnees` |
| 6 | [S-03 · Socle de l'interface : design system, en-têtes, pied de page, mises en page](S-03-socle-interface.md) | Socle | L | CI-01 | `feat/S-03-socle-interface` |
| 7 | [CD-01 · Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement)](CD-01-vm-demo.md) | CI/CD | M | CI-00 | `ci/CD-01-vm-demo` |
| 8 | [CI-03 · Dockerfile de l'interface et service web dans docker compose](CI-03-docker-interface.md) | CI/CD | S | CI-01 | `ci/CI-03-docker-interface` |
| 9 | [S-02 · Comptes, sessions et rôles (créateur, archiveur, admin)](S-02-comptes-roles.md) | API | M | S-01 | `feat/S-02-comptes-roles` |
| 10 | [P-01 · Pipeline · Dépôt : original intact, empreinte, options choisies par l'archiveur](P-01-depot-archive.md) | Pipeline IA | M | S-01, S-02 | `feat/P-01-depot-archive` |
| 11 | [A1 · Connexion](A1-connexion.md) | Interface | S | S-02, S-03 | `feat/A1-connexion` |
| 12 | [CD-02 · Déploiement continu : chaque fusion sur main part sur la VM](CD-02-deploiement-continu.md) | CI/CD | S | CD-01, CI-03 | `ci/CD-02-deploiement-continu` |
| 13 | [P-02 · Pipeline · Transcription avec timecodes (faster-whisper)](P-02-transcription.md) | Pipeline IA | M | P-01 | `feat/P-02-transcription` |
| 14 | [P-03 · Pipeline · Découpage en séquences et aperçus filigranés](P-03-decoupage-sequences.md) | Pipeline IA | M | P-02 | `feat/P-03-decoupage-sequences` |
| 15 | [C3 · Déposer une archive](C3-deposer-archive.md) | Interface | M | S-03, P-01 | `feat/C3-deposer-archive` |
| 16 | [C4 · Préparation par l'IA](C4-preparation.md) | Interface | S | C3 | `feat/C4-preparation` |
| 17 | [P-04 · Pipeline · Sous-titres traduits en local et signalés « à vérifier »](P-04-sous-titres.md) | Pipeline IA | M | P-03 | `feat/P-04-sous-titres` |
| 18 | [P-05 · Pipeline · Prix proposés avec une formule transparente](P-05-prix-proposes.md) | Pipeline IA | S | P-03 | `feat/P-05-prix-proposes` |
| 19 | [P-06 · Pipeline · Indexation : embeddings multilingues dans pgvector](P-06-indexation.md) | Pipeline IA | S | P-03 | `feat/P-06-indexation` |
| 20 | [P-07 · Pipeline · Vérification et signature de l'archiveur](P-07-verification-signature.md) | API | M | P-03, P-04, P-05, S-02 | `feat/P-07-verification-signature` |
| 21 | [P-08 · Pipeline · Recherche par le sens avec « pourquoi ce résultat »](P-08-recherche.md) | API | M | P-06, P-07 | `feat/P-08-recherche` |
| 22 | [B1 · Accueil](B1-accueil.md) | Interface | M | S-03, P-08 | `feat/B1-accueil` |
| 23 | [B2 · Résultats de recherche](B2-resultats.md) | Interface | M | S-03, P-08 | `feat/B2-resultats` |
| 24 | [B3 · Fiche séquence](B3-fiche-sequence.md) | Interface | L | B2, P-08 | `feat/B3-fiche-sequence` |
| 25 | [C7 · Corriger les sous-titres](C7-corriger-sous-titres.md) | Interface | L | C4, P-07 | `feat/C7-corriger-sous-titres` |
| 26 | [C10 · Signer et publier](C10-signer-publier.md) | Interface | M | C7, P-07 | `feat/C10-signer-publier` |
| 27 | [P-09 · Pipeline · Licences, paiement simulé et partage 70/30](P-09-licences-paiement.md) | API | M | P-08 | `feat/P-09-licences-paiement` |
| 28 | [B4 · Choisir une licence](B4-licence.md) | Interface | M | B3, P-09 | `feat/B4-licence` |
| 29 | [B6 · Licence obtenue](B6-confirmation.md) | Interface | S | B4 | `feat/B6-confirmation` |
| 30 | [CD-03 · Charger les archives de démo sur la VM (avec l'accord des intervenants)](CD-03-archives-demo.md) | Pipeline IA | M | CD-02, C10 | `feat/CD-03-archives-demo` |
| 31 | [M-01 · Mesure 1 : taux d'erreur de la transcription en derja (WER)](M-01-wer-derja.md) | Mesures | M | P-02 | `mesure/M-01-wer-derja` |
| 32 | [M-02 · Mesure 2 : qualité de la recherche (bonne séquence dans le top 3)](M-02-qualite-recherche.md) | Mesures | S | P-08 | `mesure/M-02-qualite-recherche` |
| 33 | [M-03 · Mesure 3 : coût d'une heure d'audio (temps et kWh)](M-03-cout-energie.md) | Mesures | S | P-06 | `mesure/M-03-cout-energie` |

### P1 · Finale (25 nov.)

| # | Ticket | Domaine | Taille | Dépend de | Branche |
|---|---|---|---|---|---|
| 34 | [CI-05 · Test de bout en bout du parcours de démo (Playwright)](CI-05-test-parcours-demo.md) | CI/CD | M | B6, C10 | `ci/CI-05-test-parcours-demo` |
| 35 | [P-10 · Pipeline · Téléchargement de la vidéo en haute qualité](P-10-telechargement-hd.md) | API | M | P-09 | `feat/P-10-telechargement-hd` |
| 36 | [P-11 · Pipeline · Demandes de retrait et signalements](P-11-retraits-signalements.md) | API | S | P-08 | `feat/P-11-retraits-signalements` |
| 37 | [P-12 · Pipeline · Titres et descriptions proposés par un modèle local](P-12-titres-descriptions.md) | Pipeline IA | M | P-03 | `feat/P-12-titres-descriptions` |
| 38 | [P-13 · API de l'espace admin (équipe Eterna)](P-13-api-admin.md) | Admin | M | P-09, P-11 | `feat/P-13-api-admin` |
| 39 | [A2 · Inscription](A2-inscription.md) | Interface | M | S-02, S-03 | `feat/A2-inscription` |
| 40 | [A3 · Conditions d'utilisation](A3-conditions.md) | Interface | S | S-03 | `feat/A3-conditions` |
| 41 | [B5 · Paiement](B5-paiement.md) | Interface | M | B4, P-09 | `feat/B5-paiement` |
| 42 | [B7 · Télécharger la vidéo en haute qualité](B7-telechargement.md) | Interface | M | B6, P-10 | `feat/B7-telechargement` |
| 43 | [B8 · Mon espace](B8-mon-espace.md) | Interface | M | S-03, P-09 | `feat/B8-mon-espace` |
| 44 | [B9 · Demande éducation envoyée](B9-demande-envoyee.md) | Interface | S | B4, P-09 | `feat/B9-demande-envoyee` |
| 45 | [B11 · Demander le retrait d'une vidéo](B11-demande-retrait.md) | Interface | S | B3, P-11 | `feat/B11-demande-retrait` |
| 46 | [C1 · Tableau de bord de l'archiveur](C1-tableau-de-bord.md) | Interface | M | S-03, P-01 | `feat/C1-tableau-de-bord` |
| 47 | [C2 · Mes archives](C2-mes-archives.md) | Interface | S | S-03, P-01 | `feat/C2-mes-archives` |
| 48 | [C5 · Vérifier les séquences](C5-verifier-sequences.md) | Interface | M | C4, P-07 | `feat/C5-verifier-sequences` |
| 49 | [C6 · Vérifier les titres et descriptions](C6-verifier-titres.md) | Interface | M | C5, P-07, P-12 | `feat/C6-verifier-titres` |
| 50 | [C8 · Confirmer les droits et accords](C8-confirmer-droits.md) | Interface | M | C4, P-07 | `feat/C8-confirmer-droits` |
| 51 | [C9 · Valider les prix](C9-valider-prix.md) | Interface | M | C4, P-05, P-07 | `feat/C9-valider-prix` |
| 52 | [C11 · Archive publiée](C11-archive-publiee.md) | Interface | S | C10 | `feat/C11-archive-publiee` |
| 53 | [C12 · Revenus](C12-revenus.md) | Interface | S | S-03, P-09 | `feat/C12-revenus` |
| 54 | [D2 · Admin · Demandes de licence éducation](D2-admin-education.md) | Admin | M | P-13, S-03 | `feat/D2-admin-education` |
| 55 | [D4 · Admin · Signalements et demandes de retrait](D4-admin-signalements.md) | Admin | M | P-13, S-03 | `feat/D4-admin-signalements` |

### Perspective · après le hackathon

| # | Ticket | Domaine | Taille | Dépend de | Branche |
|---|---|---|---|---|---|
| 56 | [A4 · Code de sécurité (équipe Eterna)](A4-code-securite.md) | Interface | S | S-02, A1 | `feat/A4-code-securite` |
| 57 | [B10 · Paramètres du compte](B10-parametres-compte.md) | Interface | M | S-02, S-03 | `feat/B10-parametres-compte` |
| 58 | [C13 · Paramètres de l'archiveur](C13-parametres.md) | Interface | M | S-02, S-03 | `feat/C13-parametres` |
| 59 | [D1 · Admin · Tableau de bord](D1-admin-tableau-de-bord.md) | Admin | M | P-13 | `feat/D1-admin-tableau-de-bord` |
| 60 | [D3 · Admin · Nouveaux archiveurs](D3-admin-archiveurs.md) | Admin | S | P-13 | `feat/D3-admin-archiveurs` |
| 61 | [D5 · Admin · Finances](D5-admin-finances.md) | Admin | M | P-13 | `feat/D5-admin-finances` |
| 62 | [D6 · Admin · Journal](D6-admin-journal.md) | Admin | S | P-13, S-01 | `feat/D6-admin-journal` |
