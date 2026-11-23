# Eterna

[![CI](https://github.com/Ammarieyaaa/eterna/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ammarieyaaa/eterna/actions/workflows/ci.yml) [![CD](https://github.com/Ammarieyaaa/eterna/actions/workflows/cd.yml/badge.svg)](https://github.com/Ammarieyaaa/eterna/actions/workflows/cd.yml)

**Restaurer, comprendre et retrouver les archives audiovisuelles, de manière éthique.**

Eterna est une plateforme qui restaure les archives vidéo sans rien inventer, les sous-titre (la derja, encore imparfaitement) et les découpe en séquences que les créateurs retrouvent par une simple recherche. L'archiveur fixe les conditions d'accès et est rémunéré ; le créateur obtient la séquence exacte, comprise et utilisable en règle.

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
| **Langue**    | Derja, arabe, amazigh : pas de transcription, pas de sous-titres. |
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
- **Entretiens** avec des créateurs et des détenteurs d'archives.
- **Recherche documentaire** : presse tunisienne, institutions, études scientifiques.

## La solution

### Pour l'archiveur

Télévisions, radios, cinémathèques, associations, documentaristes avec leurs rushes.

1. **Dépôt** de ses archives sur la plateforme.
2. **Restauration par IA** de l'image et du son. L'IA nettoie, elle n'invente rien ; l'original est conservé.
3. **Sous-titres** en français, en arabe standard ou dans une autre langue du modèle de traduction (anglais, espagnol…), à relire. Pas de sous-titres en derja : elle est traitée comme de l'arabe. L'amazigh n'est pas pris en charge.
4. **Découpage automatique** des longues archives en séquences.
5. **Conditions d'accès** choisies par l'archiveur : gratuit, payant ou non partagé.

### Pour le créateur

Réalisateurs, documentaristes, monteurs, journalistes, vidéastes.

1. **Recherche sémantique** : il décrit ce qu'il cherche et reçoit les séquences correspondantes, sans visionner des heures de bandes.
2. **Obtention de la séquence**, payante ou gratuite selon le choix de l'archiveur.
3. **Fiche culturelle à la demande** *(prototype)* : le créateur la demande depuis la fiche séquence (onglet « Contexte »). Elle repère les lieux, personnes et pratiques cités dans la transcription, grâce à un glossaire local de 147 sujets, reconnus aussi en écriture arabe, et affiche pour chacun une phrase de Wikipédia recopiée, avec sa source et le moment où le sujet est cité. Aucun texte n'est généré. Le glossaire a été construit et complété à partir de nos archives de démo : ailleurs, la fiche sera souvent vide. Elle est marquée « non relue par l'archiveur », qui peut la retirer. Le créateur la télécharge en PDF : chaque fichier porte un code, inscrit avec son empreinte SHA-256 au journal immuable, et la page publique « Vérifier un document » (lien en bas du site) dit si le document vient bien d'Eterna et s'il est intact. Sa validation avant affichage reste en perspective ([PX-05](https://github.com/Ammarieyaaa/eterna/issues/196)).

### Usage personnel *(en perspective, pas encore développé)*

Un espace privé, sans partage : l'utilisateur déposerait ses propres vidéos, les nettoierait et obtiendrait leur découpage. Rien ne serait publié ni visible dans la recherche ([PX-06](https://github.com/Ammarieyaaa/eterna/issues/197)).

## La place de l'IA

Chaque brique d'IA répond à l'un des quatre verrous.

| Brique                                  | Rôle                                                                                               | Verrou    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| **Restauration**                        | Nettoie l'image et le son (bruit, netteté, couleurs) sans ajouter de détails qui n'existaient pas. | Qualité   |
| **Transcription**                       | Propose une transcription, puis des sous-titres traduits, tous à relire. La derja reste imparfaite (M-01). | Langue    |
| **Découpage**                           | Repère qui parle, de quoi, où et quand, pour transformer une bande en séquences.                   | Recherche |
| **Recherche sémantique**                | Retrouve une séquence à partir d'une description en langage naturel.                               | Recherche |
| **Fiche de droits et fiche culturelle** | Prépare la fiche de droits à partir des informations de l'archive ; l'archiveur valide les droits. Fiche culturelle à la demande du créateur *(prototype)* : repères de Wikipédia recopiés et sourcés, sans texte généré, non relue. | Accès     |

L'IA prépare la matière. Le créateur fait l'œuvre, et l'archiveur décide de l'accès.

## Démarche éthique à 360°

### Nos règles

1. **On ne clone jamais la voix d'un témoin.** Sous-titres seulement : pas de doublage par IA (décision arrêtée).
2. **L'original n'est jamais modifié.** Restauration et sous-titres sont des couches séparées, toujours signalées « IA ».
3. **Droits inconnus, séquence bloquée.** C'est le réglage par défaut.
4. **Le contexte est toujours sourcé, jamais inventé.** La fiche culturelle ne génère aucun texte : chaque phrase est recopiée de sa source, avec le passage où le sujet est cité ; sans sujet reconnu, elle ne dit rien. Une séquence sans parole reçoit un titre tiré des informations de l'archive, jamais inventé.
5. **Traitement en local.** Les archives ne partent chez aucun fournisseur d'IA tiers et ne servent jamais à entraîner un modèle sans accord.

### Les six angles

| Angle                   | Notre réponse                                                               | Risque et atténuation                                                              |
| ----------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Créateurs**           | L'IA fournit la matière ; les choix artistiques restent humains.            | Doublage par IA au détriment des doubleurs : pas de doublage par IA, sous-titres seulement. |
| **Droits**              | L'archiveur fixe les conditions ; chaque obtention est tracée.              | Archiveur sans tous les droits : séquence non partagée tant que le doute subsiste. |
| **Données**             | Les archives appartiennent à l'archiveur ; aucun entraînement sans accord.  | Fuite de vidéos privées : rien de non publié n'est cherchable.                       |
| **Cultures et langues** | Le français et l'arabe deviennent cherchables et sous-titrables ; derja imparfaite, amazigh non pris en charge. | Erreurs de transcription : correction humaine, mention « non relu ».               |
| **Transparence**        | Restauration et sous-titres signalés « IA » ; original toujours accessible. | Fiche culturelle inventée : phrases recopiées de leur source, sinon rien.           |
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
    W --> R[Restauration<br/>FFmpeg]
    W --> T[Transcription<br/>Whisper]
    W --> D[Découpage<br/>sujets, pauses, plans]
    W --> E[Embeddings<br/>multilingues]
    W --> F[Fiches<br/>modèle local]
    W --> DB
    W --> S3
```

**Parcours d'une archive**

1. L'archiveur envoie un fichier. L'API le vérifie, calcule son empreinte et le place dans un espace en écriture unique : c'est l'original, il ne sera plus modifié.
2. Une tâche est mise en file. Le worker produit, dans l'ordre : la copie restaurée, la transcription, les sous-titres, les séquences, puis les embeddings.
3. Chaque résultat est une couche séparée, rattachée à l'original et marquée « produit par IA ».
4. L'archiveur relit, corrige, valide la fiche de droits et choisit les conditions d'accès. Tant qu'il n'a pas validé, la séquence n'apparaît pas dans la recherche.

**Parcours d'une recherche**

1. La requête du créateur est transformée en vecteur par le même modèle multilingue que les transcriptions.
2. PostgreSQL retourne les séquences les plus proches, filtrées par droits et par visibilité.
3. Le créateur consulte un aperçu, puis obtient la séquence selon les conditions fixées. L'opération est inscrite dans le journal des licences.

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
| Restauration    | **FFmpeg** (débruitage, désentrelacement, couleurs, volume du son)   | Traitements classiques, qui n'inventent pas de détails.                            |
| Transcription   | **faster-whisper** small ; **LinTO** tunisien (Vosk) pour la derja, si `LINTO_DERJA=true` | Exécution locale ; sur la derja, 27,1 % d'erreur par mot au lieu de 82,8 % (M-01). |
| Découpage       | **PySceneDetect** + pauses + changements de sujet (embeddings)       | On coupe au sens, aux silences et aux plans, jamais au milieu d'une phrase.        |
| Recherche       | **Embeddings multilingues** (`multilingual-e5-base`)                 | Une requête en arabe a retrouvé un passage en français ; la derja échoue (M-02).   |
| Fiches          | **Qwen2.5 1,5B** (llama.cpp) pour titres et descriptions             | Local ; se trompe souvent (M-05), donc seulement proposé. La fiche culturelle ne l'utilise pas. |
| Déploiement     | **Docker Compose**                                                   | Une commande pour lancer toute la pile.                                            |

## Sécurité

Deux audits (19 et 22 novembre), avec les attaques rejouées en tests : [docs/securite.md](docs/securite.md). Crédits et licences : page `/credits`.

- **Comptes et rôles.** Trois rôles (archiveur, créateur, administrateur). Mots de passe hachés avec Argon2, session par cookie `HttpOnly`, `Secure`, `SameSite`.
- **Contrôle d'accès.** Chaque requête vérifie le rôle et la propriété de la ressource. Une archive non publiée n'apparaît jamais dans la recherche.
- **Fichiers.** Type et taille vérifiés à l'envoi, analyse par `ffprobe` avant tout traitement, noms de fichiers générés côté serveur.
- **Originaux immuables.** Espace de stockage en écriture unique, empreinte SHA-256 enregistrée et revérifiée.
- **Liens signés.** Les vidéos ne sont jamais publiques ; chaque accès passe par un lien à durée courte.
- **Entrées.** Validation Pydantic sur toutes les routes, requêtes SQL paramétrées, limitation du débit sur la connexion et la recherche.
- **Secrets.** Variables d'environnement uniquement ; `.env` est exclu du dépôt, [.env.example](.env.example) sert de modèle.
- **Traçabilité.** Journal des dépôts, validations et obtentions de séquences.
- **Navigateur.** CORS restreint à l'interface, en-têtes de sécurité, politique de contenu stricte.

Le détail est dans [docs/securite.md](docs/securite.md).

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
│   └── pipelines/        Restauration, transcription, découpage, embeddings, fiches
├── frontend/             Interface Next.js
│   └── src/
│       ├── app/          Pages
│       ├── components/   Composants
│       └── styles/       Palette et jetons de couleur
├── infra/                Docker et scripts de base de données
├── notebooks/            Essais sur les modèles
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
- `MODE_DEMO=true` : le code de signature s'affiche à l'écran au lieu d'un SMS, et le paiement est simulé. Les écrans l'annoncent toujours.
- `SMTP_*`, `GOOGLE_CLIENT_*` (facultatifs) : codes envoyés par e-mail ([guide](docs/courriel.md)) et connexion avec Google ([guide](docs/connexion-google.md)).
- `LINTO_DERJA=true` (facultatif) : transcription de la derja par LinTO ([guide](docs/derja-linto.md)).
- `DEMO_MOT_DE_PASSE=…` : mot de passe des comptes de démonstration (étape 5).
- `DEMO_MOT_DE_PASSE_EQUIPE=…` : mot de passe du compte de l'équipe (admin), **différent** du précédent. Laissé vide, il est tiré au hasard et affiché une seule fois par le seed.

### 3. Lancer la pile

```bash
docker compose up -d --build
```

La première construction prend quelques minutes. L'API applique elle-même les migrations de la base au démarrage.

### 4. Télécharger les modèles d'IA (une seule fois par machine)

Tout le traitement est local (règle 5) : les modèles sont téléchargés une fois dans le volume `modeles`, puis lus sans réseau. La fiche culturelle aussi : ses phrases de Wikipédia (CC BY-SA 4.0) sont figées dans `worker/pipelines/glossaire_culturel.json`, reconstruit à la main par `scripts/construire_glossaire_culturel.py`.

```bash
docker compose run --rm worker python -m pipelines.transcription --telecharger   # transcription (Whisper)
docker compose run --rm worker python -m pipelines.transcription_linto --telecharger   # derja (LinTO, 542 Mo, facultatif : docs/derja-linto.md)
docker compose run --rm api python -m app.services.embeddings --telecharger      # recherche par le sens (E5)
docker compose run --rm worker python -m pipelines.sous_titres --telecharger     # sous-titres traduits (M2M-100, 491 Mo)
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

Cinq mesures, faites en local, sur nos archives de démo ou, pour la derja et la traduction, sur des jeux publics annotés. Méthode, machine et procédure :
[docs/mesures.md](docs/mesures.md). Aucun chiffre n'est écrit à la main : chaque résultat
est la sortie d'un script du dépôt.

| Mesure | Résultat | Script |
|---|---|---|
| WER sur 10 min de derja annotée (TunSwitch) : Whisper / LinTO (intégré derrière un réglage, avantagé par le test) | **82,8 % / 27,1 %** | `notebooks/mesure_wer.py` |
| Bonne séquence dans le top 3, sur 20 requêtes écrites à l'avance (par une IA, corpus de 92 séquences) | **12 / 20 (60 %)** | `scripts/mesure_recherche.py` |
| Temps et kWh (CodeCarbon) pour 1 h d'audio, sur un portable sans GPU | **17 à 44 min**, 0,008 à 0,025 kWh estimés (deux archives, extrapolé) | `scripts/mesure_cout.py` |
| Qualité des sous-titres français (chrF sur 100, jeu public FLORES-200) | derja **44,6**, arabe 53,3, anglais 63,6 | `scripts/mesure_sous_titres.py` |
| Titres et descriptions de l'IA : gardés par un relecteur, puis contrôlés (par une IA) | **20 / 20 gardés, dont 12 avec une erreur claire** | `scripts/mesure_titres.py` |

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
- [x] Licence et paiement simulés, part de 70 % pour l'archiveur
- [x] Demandes de retrait et signalements (séquence bloquée tout de suite)
- [x] Espace créateur et espace archiveur ; espace admin pour les demandes éducation, les signalements et les retraits
- [x] Espace admin : tableau de bord, nouveaux archiveurs, finances, journal
- [x] Parcours de démo testé de bout en bout (Playwright, en CI)
- [x] Les 5 mesures : derja, recherche, coût, sous-titres, titres (voir [Mesures](#mesures))
- [x] Titres et descriptions proposés par un modèle local, à corriger (12 erreurs sur 20 à la mesure)
- [x] Restauration de l'image et du son
- [x] Derja : modèle tunisien LinTO, derrière un réglage
- [x] Connexion avec Google et codes de sécurité par e-mail
- [x] Fiche culturelle sourcée, prototype à la demande du créateur
- [ ] Fiche culturelle validée par l'archiveur *(en perspective, PX-05)*

## Limites

- **La derja reste imparfaite** : 27,1 % d'erreur par mot avec LinTO sur un test qui lui est favorable (82,8 % avec Whisper, sans `LINTO_DERJA`), et sa traduction est faible (M-04). Tout est à relire. Les sous-titres non relus sont signalés comme tels.
- **Les titres et descriptions de l'IA peuvent être faux tout en paraissant justes** (M-05) : la signature ne suffit pas à l'empêcher.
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
