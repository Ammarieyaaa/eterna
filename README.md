# Eterna

[![CI](https://github.com/Ammarieyaaa/eterna/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ammarieyaaa/eterna/actions/workflows/ci.yml) [![CD](https://github.com/Ammarieyaaa/eterna/actions/workflows/cd.yml/badge.svg)](https://github.com/Ammarieyaaa/eterna/actions/workflows/cd.yml)

**Restaurer, comprendre et retrouver les archives audiovisuelles, de manière éthique.**

Eterna est une plateforme qui prépare les archives vidéo avec une IA qui tourne en local : elle transcrit la parole (derja comprise), traduit les sous-titres et découpe les archives en séquences que les créateurs retrouvent par une simple description. Une restauration optionnelle nettoie l'image et le son, sans rien inventer. L'archiveur vérifie, signe, fixe ses prix et touche 70 % de chaque licence ; le créateur obtient la séquence exacte, utilisable en règle.

> Projet présenté au hackathon **IA Éthique 360** (5ᵉ édition), organisé par la Junior Entreprise INSAT et l'Organisation internationale de la Francophonie.
> Sous-thématique : l'intégration de l'intelligence artificielle dans l'industrie audiovisuelle à vocation culturelle.

**État du dépôt : prototype fonctionnel.** Le parcours de démo (déposer, préparer par l'IA, vérifier, signer, retrouver par une recherche, obtenir une licence) marche de bout en bout et il est testé en CI. Ce qui reste est dans la [feuille de route](#feuille-de-route) ; les mesures sont dans [Mesures](#mesures).

---

## Sommaire

1. [Le problème](#le-problème)
2. [Comment nous l'avons détecté](#comment-nous-lavons-détecté)
3. [La solution](#la-solution)
4. [La place de l'IA](#la-place-de-lia)
5. [Démarche éthique à 360°](#démarche-éthique-à-360)
6. [Architecture](#architecture)
7. [Stack technique](#stack-technique)
8. [Sécurité](#sécurité)
9. [Structure du dépôt](#structure-du-dépôt)
10. [Démarrage](#démarrage)
11. [Mesures](#mesures)
12. [Feuille de route](#feuille-de-route)
13. [Modèle économique](#modèle-économique)
14. [Limites](#limites)
15. [Équipe](#équipe)
16. [Sources](#sources)

---

## Le problème

> Un créateur qui a besoin d'une vidéo d'archive doit visionner des heures de bandes dégradées, non décrites et souvent dans un dialecte jamais transcrit, sans savoir à quelles conditions il peut l'utiliser ; il renonce, et ces archives restent invisibles et sans valeur pour ceux qui les détiennent.

Quatre verrous bloquent l'usage des archives :

| Verrou        | Ce qui bloque                                                     |
| ------------- | ----------------------------------------------------------------- |
| **Qualité**   | Image et son abîmés par le temps.                                 |
| **Langue**    | Derja, arabe, wolof, créole… : pas de transcription, pas de sous-titres. |
| **Recherche** | Des heures de bandes, aucune description à la séquence.           |
| **Accès**     | Aucune règle simple pour obtenir ou payer une vidéo.              |

Quelques repères publics (liens dans [Sources](#sources)) :

- Une réalisatrice tunisienne rapporte qu'il lui a fallu deux ans pour reconstituer les archives de son documentaire, auprès de trois institutions, à un coût élevé.
- Les Archives nationales de Tunisie indiquent qu'une grande partie des archives audiovisuelles des établissements publics est en mauvais état. Elles recensent 286 000 films, dont de nombreux dégradés.
- La présidence du gouvernement détient plus de 231 000 enregistrements vidéo ; la Radio tunisienne, environ 200 000 enregistrements sonores.
- Sans adaptation, les modèles de reconnaissance vocale généralistes font entre 50 % et plus de 100 % d'erreurs sur le dialecte tunisien.

## Comment nous l'avons détecté

Nous suivons la méthode du cahier des charges : observer, écouter, vérifier, formuler.

- **Sondage en ligne** auprès de réalisateurs, monteurs, producteurs et étudiants en cinéma : 13 questions sur la recherche d'archives, les obstacles rencontrés, la langue et les droits.
- **Recherche documentaire** : presse tunisienne, institutions, études scientifiques.
- **Entretiens** avec des créateurs et des détenteurs d'archives : pas encore menés (voir la [feuille de route](#feuille-de-route)).

## La solution

### Pour l'archiveur

Télévisions, radios, cinémathèques, associations, documentaristes avec leurs rushes.

1. **Dépôt** de ses archives, en cochant ce que l'IA doit préparer. L'original est gardé tel quel, avec son empreinte SHA-256.
2. **Transcription** de la parole (derja, arabe, français…) et **sous-titres traduits** en local (français, arabe, anglais, espagnol, wolof, créole haïtien, lingala).
3. **Découpage automatique** en séquences de 20 s à 5 min, sur les changements de sujet, les pauses et les changements de plan.
4. **Titres et descriptions proposés** pour chaque séquence, et **prix proposés** par une formule.
5. **Restauration optionnelle** de l'image et du son par des filtres classiques (FFmpeg), sans IA générative : livrée à côté de l'original, jamais à sa place.
6. **Vérification et signature** : l'archiveur relit tout, fixe ses prix, puis signe. Rien n'est publié avant. Sans prix, seule la licence éducative gratuite est proposée.

### Pour le créateur

Réalisateurs, documentaristes, monteurs, journalistes, vidéastes.

1. **Recherche par le sens** : il décrit ce qu'il cherche et reçoit les séquences correspondantes, avec la raison de chaque résultat, sans visionner des heures de bandes.
2. **Licence** documentaire ou réseaux sociaux (payante, paiement par Flouci en mode test ; carte, e-DINAR et PayPal simulés), ou **éducative gratuite**, valable un an sur justificatif.
3. **Téléchargement** de la séquence, avec ses sous-titres incrustés ou en fichier, et sa version restaurée si elle existe.

### En perspective (pas encore développé)

- **Fiche culturelle sourcée** : elle expliquera ce qui se passe dans la vidéo, sources à l'appui.
- **Usage personnel** : un espace privé pour nettoyer et découper ses propres vidéos, sans rien publier. Aujourd'hui, ce qu'un archiveur dépose reste privé tant qu'il ne signe pas.
- **Connexion avec Google** et **interface en plusieurs langues**.

## La place de l'IA

Chaque brique d'IA répond à l'un des quatre verrous.

| Brique | Modèle (local) | Rôle | Verrou |
| --- | --- | --- | --- |
| **Transcription** | Whisper small (faster-whisper) | Écrit ce qui est dit, avec les timecodes. | Langue |
| **Sous-titres** | M2M-100 418M | Traduit la transcription (l'amazigh n'est pas couvert : rien n'est inventé). | Langue |
| **Découpage** | E5 + PySceneDetect | Coupe sur les changements de sujet, les pauses et les changements de plan, avec une raison pour chaque coupe. | Recherche |
| **Titres et descriptions** | Qwen2.5 1,5B (llama.cpp) | Propose un titre et une description par séquence ; sans parole, titre tiré des informations de l'archive. | Recherche |
| **Recherche par le sens** | multilingual-e5-base + pgvector | Retrouve une séquence à partir d'une description en langage naturel. | Recherche |

**Ce qui n'est pas de l'IA :** la **restauration** (filtres FFmpeg : désentrelacement, débruitage, contraste, souffle, volume), les **prix proposés** (une formule) et la **détection des plans** (différence d'image). Pourquoi ces modèles, et leurs performances publiées : [docs/choix-des-modeles.md](docs/choix-des-modeles.md).

L'IA prépare la matière. L'archiveur vérifie, signe et décide de l'accès ; le créateur fait l'œuvre.

## Démarche éthique à 360°

### Nos règles

1. **On ne clone jamais la voix d'un témoin.** Sous-titres par défaut.
2. **L'original n'est jamais modifié.** Transcription, sous-titres et restauration sont des couches séparées ; ce qui vient de l'IA est signalé comme tel, et la restauration est annoncée « sans IA générative ».
3. **Droits inconnus, séquence bloquée.** C'est le réglage par défaut.
4. **Le contexte est toujours sourcé, jamais inventé.** Sans source, la fiche culturelle (en perspective) ne dira rien. Aujourd'hui, une séquence sans parole reçoit un titre tiré des informations de l'archive, jamais inventé.
5. **Traitement en local.** Les archives ne partent chez aucun fournisseur d'IA tiers et ne servent jamais à entraîner un modèle sans accord.

### Les six angles

| Angle                   | Notre réponse                                                               | Risque et atténuation                                                              |
| ----------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Créateurs**           | L'IA fournit la matière ; les choix artistiques restent humains.            | Doublage par IA au détriment des doubleurs : sous-titres par défaut.               |
| **Droits**              | L'archiveur fixe les conditions ; chaque obtention est tracée.              | Archiveur sans tous les droits : séquence non partagée tant que le doute subsiste. |
| **Données**             | Les archives appartiennent à l'archiveur ; aucun entraînement sans accord.  | Fuite de vidéos privées : rien n'est cherchable sans signature ; liens signés de 5 min. |
| **Cultures et langues** | La derja, l'arabe, le wolof, le créole et le lingala deviennent cherchables et sous-titrés. | Erreurs de transcription : correction humaine, mention « non relu ». Amazigh non couvert par la traduction. |
| **Transparence**        | Ce qui vient de l'IA est signalé à l'écran (« elle peut se tromper ») ; original toujours accessible. | Titre inventé : sans parole, titre tiré des informations de l'archive. |
| **Planète**             | Un seul traitement au dépôt, modèles légers, aucune génération vidéo.       | Restauration coûteuse en calcul : appliquée à la demande.                          |

Le détail est dans [docs/ethique.md](docs/ethique.md).

## Architecture

```mermaid
flowchart LR
    A[Archiveur] -->|dépôt| WEB
    C[Créateur] -->|recherche| WEB
    WEB[Interface web<br/>Next.js] --> API[API<br/>FastAPI]
    API --> DB[(PostgreSQL<br/>+ pgvector)]
    API --> S3[(Stockage objet<br/>MinIO)]
    API --> Q[[File de tâches<br/>Redis]]
    Q --> W[Worker IA]
    W --> R[Restauration<br/>FFmpeg, optionnelle]
    W --> T[Transcription<br/>Whisper]
    W --> ST[Sous-titres<br/>M2M-100]
    W --> D[Découpage<br/>sujet + pauses + plans]
    W --> E[Embeddings<br/>E5 multilingue]
    W --> L[Titres<br/>Qwen, llama.cpp]
    W --> DB
    W --> S3
```

**Parcours d'une archive**

1. L'archiveur envoie un fichier. L'API le vérifie, calcule son empreinte et le range dans un espace en écriture unique (verrouillage d'objet MinIO) : c'est l'original, il ne sera plus modifié.
2. Une tâche est mise en file. Le worker fait, dans l'ordre : vérification de l'empreinte, extraction du son, restauration (si demandée), transcription, découpage, sous-titres, titres, prix proposés, indexation.
3. Chaque résultat est une couche séparée, rattachée à l'original.
4. L'archiveur vérifie les séquences, les titres, les sous-titres, les droits et les accords, puis les prix, et signe (case, nom et code de sécurité, envoyé par e-mail ou affiché en mode démo). Tant qu'il n'a pas signé, aucune séquence n'apparaît dans la recherche.

**Parcours d'une recherche**

1. La requête du créateur est transformée en vecteur par le même modèle multilingue que les transcriptions.
2. PostgreSQL retourne les séquences les plus proches, filtrées par droits et par visibilité.
3. Le créateur consulte un aperçu, puis obtient une licence selon les conditions fixées. L'opération est inscrite dans le journal, impossible à modifier.

Le détail est dans [docs/architecture.md](docs/architecture.md).

## Stack technique

Le choix vise un développement rapide, des outils ouverts et un traitement entièrement local.

| Couche          | Choix                                                                | Pourquoi                                                                           |
| --------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Interface       | **Next.js** (React, TypeScript) + **Tailwind CSS**                   | Rapide à construire, typé, rendu côté serveur.                                     |
| API             | **FastAPI** (Python) + **Pydantic**                                  | Même langage que l'IA, validation des entrées intégrée, documentation automatique. |
| Base de données | **PostgreSQL** + **pgvector**                                        | Une seule base pour les données et la recherche vectorielle.                       |
| Stockage        | **MinIO** (compatible S3)                                            | Auto-hébergé, liens signés à durée limitée.                                        |
| Tâches longues  | **Redis** + **RQ**                                                   | File simple pour les traitements vidéo.                                            |
| Restauration    | **FFmpeg** (désentrelacement, débruitage, contraste, souffle, volume) | Traitements classiques, qui n'inventent pas de détails.                           |
| Transcription   | **faster-whisper**, modèle Whisper small (int8)                      | Exécution locale sur processeur ; un modèle adapté au tunisien (LinTO) peut le remplacer pour la derja (`WHISPER_MODELE_DERJA`). |
| Sous-titres     | **M2M-100 418M** (CTranslate2, int8)                                 | Licence MIT ; NLLB-200 est non commercial.                                         |
| Découpage       | **PySceneDetect** + pauses + changements de sujet (E5)               | Coupes visuelles et changements de sujet, jamais au milieu d'une phrase.           |
| Recherche       | **multilingual-e5-base** + pgvector                                  | Une requête en français retrouve un passage en arabe.                              |
| Titres          | **Qwen2.5 1,5B Instruct** via **llama.cpp**                          | Licence Apache 2.0, processeur seul ; aucune donnée ne sort de la machine.         |
| Paiement        | **Flouci** (environnement de test)                                   | Page de paiement hébergée par Flouci ; carte, e-DINAR et PayPal encore simulés.    |
| Codes de sécurité | **E-mail** (SMTP)                                                  | Code de signature et code de l'équipe ; affichés à l'écran en mode démo sans SMTP. |
| Déploiement     | **Docker Compose**, Caddy en ligne                                   | Une commande pour lancer toute la pile.                                            |

## Sécurité

- **Comptes et rôles.** Trois rôles (archiveur, créateur, administrateur). Mots de passe hachés avec Argon2, session par cookie `HttpOnly`, `Secure`, `SameSite`.
- **Contrôle d'accès.** Chaque requête vérifie le rôle et la propriété de la ressource ; une archive d'un autre archiveur renvoie 404. Une vue SQL unique décide de ce qui est visible. Second facteur (code par e-mail) pour l'équipe.
- **Fichiers.** Type et taille vérifiés à l'envoi, analyse par `ffprobe` avant tout traitement, noms de fichiers générés côté serveur.
- **Originaux immuables.** Espace de stockage en écriture unique (verrouillage d'objet MinIO), empreinte SHA-256 enregistrée et revérifiée.
- **Liens signés.** Les vidéos ne sont jamais publiques ; chaque accès passe par un lien à durée courte.
- **Entrées.** Validation Pydantic sur toutes les routes, requêtes SQL paramétrées, limitation du débit (connexion, inscription, dépôt, recherche, codes, signalements).
- **Secrets.** Variables d'environnement uniquement ; `.env` est exclu du dépôt, [.env.example](.env.example) sert de modèle.
- **Traçabilité.** Journal en ajout seul (déclencheur SQL), chaîné par empreintes SHA-256 : dépôts, préparations, signatures, licences, paiements, décisions.
- **Navigateur.** CORS restreint à l'interface ; en ligne, Caddy ajoute HTTPS et les en-têtes de sécurité (HSTS, CSP, `X-Frame-Options`).

Un audit (19 novembre 2026) a corrigé 13 points ; les 6 points restants sont listés publiquement. Le détail est dans [docs/securite.md](docs/securite.md).

## Structure du dépôt

```
eterna/
├── backend/              API FastAPI
│   ├── app/
│   │   ├── api/          Routes (archives, séquences, recherche, licences, comptes)
│   │   ├── core/         Configuration, sécurité, sessions
│   │   ├── models/       Tables de la base
│   │   ├── schemas/      Schémas d'entrée et de sortie
│   │   ├── services/     Logique métier
│   │   └── main.py
│   └── tests/
├── worker/               Traitements IA
│   └── pipelines/        Restauration, transcription, découpage, sous-titres, titres, prix, embeddings
├── frontend/             Interface Next.js
│   └── src/
│       ├── app/          Pages
│       ├── components/   Composants
│       └── styles/       Palette et jetons de couleur
├── infra/                Docker et scripts de base de données
├── notebooks/            Mesure du WER (M-01)
├── scripts/              Mesures M-02 et M-03, archives de démo, CD, Kanban
├── docs/                 Architecture, éthique, sécurité, sources
├── docker-compose.yml
└── .env.example
```

## Démarrage

Toute la pile tourne avec Docker Compose. Le parcours de démo (déposer, vérifier, signer, retrouver par une recherche, obtenir une licence) est testé de bout en bout dans un navigateur à chaque pull request (Playwright, ticket CI-05).

**Prérequis :** Docker Desktop (virtualisation activée dans le BIOS) et Git. Node.js seulement pour travailler sur l'interface avec rechargement à chaud.

### 1. Récupérer le code

```bash
git clone git@github.com:Ammarieyaaa/eterna.git
cd eterna
```

### 2. Créer le fichier `.env` (jamais commité)

```bash
cp .env.example .env
```

Dans `.env` :

- `POSTGRES_PASSWORD`, `MINIO_ROOT_PASSWORD`, `SECRET_KEY` : des valeurs longues et aléatoires (par exemple `openssl rand -hex 32`). Le mot de passe de PostgreSQL se répète dans `DATABASE_URL`.
- `MODE_DEMO=true` : sans envoi d'e-mail configuré (`SMTP_*`), le code de signature et le code de l'équipe s'affichent à l'écran. Les écrans l'annoncent toujours.
- `SMTP_*` (facultatif) : envoi des codes par e-mail, voir [docs/courriel.md](docs/courriel.md).
- `FLOUCI_*` (facultatif) : paiement Flouci en mode test, voir [docs/paiement-flouci.md](docs/paiement-flouci.md). Sans clés, le paiement Flouci est simulé, comme la carte, e-DINAR et PayPal.
- `DEMO_MOT_DE_PASSE=…` : mot de passe des comptes de démonstration (étape 5).
- `DEMO_MOT_DE_PASSE_EQUIPE=…` : mot de passe du compte de l'équipe (admin), **différent** du précédent. Laissé vide, il est tiré au hasard et affiché une seule fois par le seed.

### 3. Lancer la pile

```bash
docker compose up -d --build
```

La première construction prend quelques minutes. L'API applique elle-même les migrations de la base au démarrage.

### 4. Télécharger les modèles d'IA (une seule fois par machine)

Tout le traitement est local (règle 5) : les modèles sont téléchargés une fois dans le volume `modeles`, puis lus sans réseau.

```bash
docker compose run --rm worker python -m pipelines.transcription --telecharger   # transcription (Whisper)
docker compose run --rm api python -m app.services.embeddings --telecharger      # recherche par le sens (E5)
docker compose run --rm worker python -m pipelines.sous_titres --telecharger     # sous-titres traduits (M2M-100, 491 Mo)
docker compose run --rm worker python -m pipelines.fiches --telecharger          # titres et descriptions (Qwen2.5 1,5B, 1,1 Go)
```

Sans le modèle de traduction, l'étape « sous-titres » échoue, et l'indexation pour la recherche, qui vient après, ne tourne pas.

### 5. Créer les comptes de démonstration

```bash
docker compose exec api python -m app.seed
```

| Compte | Rôle |
|---|---|
| `amel.haddad@exemple.org` | archiveur : dépose, vérifie et signe |
| `nadia.benali@exemple.org` | créateur : cherche et obtient une licence |
| `ines@exemple.org` | équipe Eterna : admin |

Amel et Nadia utilisent `DEMO_MOT_DE_PASSE`. Ines (équipe) utilise `DEMO_MOT_DE_PASSE_EQUIPE` : donner le mot de passe de démo au jury n'ouvre jamais l'espace de l'équipe.

### 6. Ouvrir

- Interface : http://localhost:3000 (l'API est jointe à travers `/api/…`)
- API : http://localhost:8000 (documentation sur `/docs`, état sur `/health`)
- Console MinIO : http://localhost:9001

### Commandes utiles

| Besoin | Commande |
|---|---|
| Voir les services | `docker compose ps` |
| Suivre la préparation par l'IA | `docker compose logs -f worker` |
| Arrêter | `docker compose down` |
| Tout remettre à zéro (efface les données) | `docker compose down -v` |
| Interface avec rechargement à chaud | `docker compose stop web`, puis `cd frontend && npm install && npm run dev` |

### Tests

```bash
cd frontend && npm test && npm run lint   # interface
```

Les tests de l'API et du worker ont besoin d'une base PostgreSQL de test (avec pgvector) : la CI les lance à chaque pull request, avec le parcours de démo complet dans un navigateur (voir `.github/workflows/ci.yml`).

### Problèmes fréquents

- **« Port already in use » sur 5432 ou 5433** : un PostgreSQL local occupe le port. Arrêtez-le, ou créez un `docker-compose.override.yml` (non commité) qui retire les ports publiés de `db` (`ports: !reset []`).
- **Docker ne démarre pas** : la virtualisation est désactivée dans le BIOS.

La VM de démonstration en ligne (HTTPS, pare-feu, déploiement) est décrite dans [docs/deploiement.md](docs/deploiement.md).

## Mesures

Trois mesures, faites sur nos propres données, en local. Méthode, machine et procédure :
[docs/mesures.md](docs/mesures.md). Aucun chiffre n'est écrit à la main : chaque résultat
est la sortie d'un script du dépôt.

| Mesure | Résultat | Script |
|---|---|---|
| WER sur 5 min de derja : Whisper / LinTO tunisien | à mesurer | `notebooks/mesure_wer.py` |
| Bonne séquence dans le top 3, sur 20 requêtes écrites à l'avance | à mesurer | `scripts/mesure_recherche.py` |
| Temps et kWh (CodeCarbon) pour 1 h d'audio | à mesurer avec le script ; un premier relevé brut de CodeCarbon (intégré au worker) donne environ 0,008 kWh par heure d'audio, sur une seule archive de 1 h 07 (ordinateur portable, 20 novembre 2026) | `scripts/mesure_cout.py` |

## Feuille de route

- [x] Problème formulé, verrous identifiés
- [x] Sondage rédigé et publié
- [x] Architecture et stack choisies
- [x] Palette et maquettes des écrans
- [ ] Entretiens de terrain et dépouillement du sondage
- [x] Dépôt d'une archive, original conservé tel quel avec son empreinte SHA-256
- [x] Transcription avec timecodes (faster-whisper, en local)
- [x] Découpage en séquences, aperçus filigranés
- [x] Sous-titres traduits en local (M2M-100), marqués « à vérifier »
- [x] Prix proposés par une formule transparente, validés par l'archiveur
- [x] Vérification et signature de l'archiveur (attestation datée, journal)
- [x] Recherche par le sens, avec « pourquoi ce résultat », filtrée par les droits
- [x] Licences, part de 70 % pour l'archiveur ; licence éducative gratuite valable un an, renouvelable
- [x] Paiement Flouci (environnement de test) ; carte, e-DINAR et PayPal encore simulés
- [x] Codes de sécurité envoyés par e-mail (SMTP)
- [x] Demandes de retrait et signalements (séquence bloquée tout de suite)
- [x] Espaces créateur, archiveur et équipe (tableau de bord, nouveaux archiveurs, finances, journal, demandes éducation, signalements, retraits)
- [x] Titres et descriptions proposés par un modèle local (Qwen2.5 1,5B)
- [x] Restauration de l'image et du son (FFmpeg), livrée à côté de l'original
- [x] Découpage par le sens (changements de sujet), séquences jusqu'à 5 min
- [x] Mentions de transparence sur ce que fait l'IA
- [x] Parcours de démo testé de bout en bout (Playwright, en CI)
- [ ] Les 3 mesures : scripts prêts, résultats à mesurer (voir [Mesures](#mesures))
- [ ] VM de démonstration et déploiement continu (prêts, pas encore branchés)
- [ ] Fiche culturelle sourcée *(en perspective)*
- [ ] Usage personnel *(en perspective)*
- [ ] Paiement réel par carte et e-DINAR, connexion avec Google, interface multilingue *(en perspective)*

## Limites

- **La transcription de la derja reste imparfaite**, et son taux d'erreur n'est pas encore mesuré (M-01). Rien n'est publié sans relecture.
- **Tout tourne sur processeur**, sans carte graphique : préparer une heure de vidéo prend de l'ordre de 20 minutes sur un ordinateur portable.
- **La démonstration tourne en local** : la VM et le déploiement continu ne sont pas encore branchés.
- **Restaurer sans inventer est une contrainte.** Nous nous en tenons aux traitements classiques ; les outils qui fabriquent des détails sont écartés.
- **Une licence automatique ne couvre pas tout.** Le droit à l'image et à la voix des personnes filmées peut exiger un accord distinct.
- **L'accès à de vraies archives** dépend d'accords avec leurs détenteurs.

## Équipe

- **AMMARI Eya**
- **JRAD Ahmed El Mustafa**
- **GDARA Malek**
- **SKHIRI Ahmed**
- **BEN HAZEM Ahmed Omar**

## Sources

La liste complète, avec ce que dit chaque source, est dans [docs/sources.md](docs/sources.md).

- La Presse de Tunisie, entretien avec la réalisatrice Olfa Chakroun, 3 novembre 2026.
- Webmanagercenter, colloque des Archives nationales sur le patrimoine audiovisuel, 30 octobre 2025.
- Archives nationales de Tunisie, bilan de numérisation, avril 2026.
- Journal of Information Sciences, étude sur l'IA et les archives de la télévision tunisienne, juillet 2025.
- LinTO, jeux de données pour la reconnaissance vocale du dialecte tunisien, arXiv, 2025.
- UNESCO et IASA, Magnetic Tape Alert Project.
