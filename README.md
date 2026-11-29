# Eterna

[![CI](https://github.com/Ammarieyaaa/eterna/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ammarieyaaa/eterna/actions/workflows/ci.yml) [![CD](https://github.com/Ammarieyaaa/eterna/actions/workflows/cd.yml/badge.svg)](https://github.com/Ammarieyaaa/eterna/actions/workflows/cd.yml)

**Notre histoire, préservée pour demain.** Retrouver · Restaurer · Transmettre.

> « L'IA prépare, l'humain décide, les personnes filmées consentent. »

Eterna est une plateforme qui restaure les archives vidéo sans rien inventer, les sous-titre (la derja, encore imparfaitement) et les découpe en séquences que les créateurs retrouvent par une simple recherche. L'archiveur fixe les conditions d'accès et est rémunéré ; le créateur obtient la séquence exacte, comprise et utilisable en règle.

> Projet présenté au hackathon **IA Éthique 360** (5ᵉ édition), organisé par la Junior Entreprise INSAT et l'Organisation internationale de la Francophonie.
> Sous-thématique : l'intégration de l'intelligence artificielle dans l'industrie audiovisuelle à vocation culturelle.

**État du dépôt : prototype fonctionnel.** Le parcours de démo (déposer, préparer par l'IA, vérifier, signer, retrouver par une recherche, obtenir une licence) marche de bout en bout et il est testé en CI. Ce qui reste est dans la [feuille de route](#feuille-de-route) ; les mesures sont dans [Mesures](#mesures).

**Documentation complète :** [docs/README.md](docs/README.md), avec le [guide d'utilisation](docs/guide-utilisation.md) rôle par rôle, l'[architecture](docs/architecture.md), l'[éthique](docs/ethique.md), la [sécurité](docs/securite.md), les [mesures](docs/mesures.md) et le [choix des modèles](docs/choix-des-modeles.md). Les routes de l'API sont documentées par FastAPI sur `/docs`.

### En bref : ce qui marche

| | Fonctionnalité |
|---|---|
| **Marche** | Dépôt d'une vidéo, original conservé tel quel avec son empreinte SHA-256 |
| **Marche** | Préparation par l'IA, en local : restauration (FFmpeg), transcription avec timecodes, découpage en séquences, sous-titres traduits, titres proposés |
| **Marche** | Vérification par l'archiveur : texte, sous-titres, droits, prix, puis signature (attestation datée, journal) |
| **Marche** | Recherche en langage naturel, filtrée par les droits, avec « pourquoi ce résultat » (phrase surlignée et score) |
| **Marche** | Licences documentaire, réseaux sociaux et éducation ; partage 80 / 20 affiché des deux côtés |
| **Marche** | Demandes de retrait (séquence bloquée tout de suite), espace de l'équipe, journal en ajout seul |
| **Marche** | Connexion avec Google, codes de sécurité par e-mail, interface en français, arabe (de droite à gauche) et anglais |
| **Marche** | Fiche culturelle (prototype) : repères sourcés, sans texte généré, relus et validés par l'archiveur avant d'être montrés au créateur |
| **En partie** | Derja : bien meilleure avec LinTO (réglage `LINTO_DERJA`), mais encore 27 % d'erreur par mot ; sa traduction reste faible |
| **En partie** | Paiement : Flouci réel en environnement de test ; carte, e-DINAR et PayPal simulés |
| **Pas encore** | Amazigh, paiement réel en production, usage personnel, offre institutions |

---

## Sommaire

1. [Le problème](#le-problème)
2. [Comment nous l'avons détecté](#comment-nous-lavons-détecté)
3. [Ce qui existe ne suffit pas](#ce-qui-existe-ne-suffit-pas)
4. [La solution](#la-solution)
5. [La place de l'IA](#la-place-de-lia)
6. [Démarche éthique à 360°](#démarche-éthique-à-360)
7. [Architecture](#architecture)
8. [Stack technique](#stack-technique)
9. [Sécurité](#sécurité)
10. [Structure du dépôt](#structure-du-dépôt)
11. [Démarrage](#démarrage)
12. [Mesures](#mesures)
13. [Feuille de route](#feuille-de-route)
14. [Modèle économique](#modèle-économique)
15. [Impact et francophonie](#impact-et-francophonie)
16. [Limites](#limites)
17. [Équipe](#équipe)
18. [Sources](#sources)

---

## Le problème

> Un créateur qui a besoin d'une vidéo d'archive doit visionner des heures de bandes dégradées, non décrites et souvent dans un dialecte jamais transcrit, sans savoir à quelles conditions il peut l'utiliser ; il renonce, et ces archives restent invisibles et sans valeur pour ceux qui les détiennent.

**L'histoire de Karim** *(personnage composite, construit à partir de nos entretiens)*. Karim termine un documentaire sur les musiques d'Afrique du Nord, pays par pays : griots en Mauritanie, gnawa au Maroc, raï en Algérie, musique traditionnelle en Libye, Oum Kalthoum en Égypte. Pour la Tunisie, aucun résultat : la séquence existe sans doute quelque part, mais personne ne sait la retrouver. « Si les archives n'existent pas, la Tunisie n'existe pas dans mon film. »

Karim n'est pas un cas isolé. Dans nos entretiens, Khedher Hidri, documentaliste en chef à la Télévision tunisienne, explique qu'une recherche précise peut prendre une à deux journées et que des demandes de recherche sont abandonnées, faute de retrouver les séquences demandées. Iyed Mnouchi décrit 8 à 10 heures de visionnage sur place pour quelques secondes utilisables. Ces entretiens ont été enregistrés avec leur accord ; les enregistrements ne sont pas dans le dépôt.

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
- La présidence du gouvernement détient plus de 231 000 enregistrements vidéo ; la Radio tunisienne, environ 200 000 enregistrements sonores. En 2023, 10 014 bobines ont été transférées vers la Bibliothèque nationale.
- En 2011 déjà, 20 à 25 % des archives radio et télévision de l'ETT et de l'ERT étaient jugées irrécupérables (chiffre ancien, cité avec sa date).
- Sans adaptation, les modèles de reconnaissance vocale généralistes font entre 50 % et plus de 100 % d'erreurs sur le dialecte tunisien.

## Comment nous l'avons détecté

Nous suivons la méthode du cahier des charges : observer, écouter, vérifier, formuler.

- **Sondage en ligne** auprès de réalisateurs, monteurs, producteurs et étudiants en cinéma : 13 questions sur la recherche d'archives, les obstacles rencontrés, la langue et les droits.
- **Entretiens** avec des créateurs et des détenteurs d'archives.
- **Recherche documentaire** : presse tunisienne, institutions, études scientifiques.

## Ce qui existe ne suffit pas

Notre lecture des offres publiques de chaque solution :

| Solution | Recherche par le sens | Derja | Restauration et découpage | Licence à la séquence | Ouvert aux petits fonds |
|---|---|---|---|---|---|
| Moments Lab | Oui | Non ciblé | Partiel | Non ciblé | Non ciblé |
| INA MediaClip | Partiel | Non ciblé | Non ciblé | Oui | Non |
| Télévision tunisienne | Partiel | Non | Non ciblé | Non ciblé | Non ciblé |
| Whisper, CapCut | Non ciblé | Partiel (Whisper : 82,8 % d'erreur par mot, M-01) | Partiel | Non ciblé | Oui |

Les briques existent. Le parcours que nous voulons unifier, de l'archive brute à la séquence licenciée, reste notre terrain d'innovation.

## La solution

De l'archive brute à la séquence exploitable. **L'IA prépare. L'humain décide.**

| Qui | Parcours |
|---|---|
| **Archiveur** | Dépose → L'IA prépare → Vérifie → Fixe ses conditions → Signe → Publie |
| **Créateur** | Cherche par le sens → Prévisualise → Voit droits et prix → Choisit sa licence → Obtient la séquence |

De l'introuvable au retrouvable : là où une recherche par mots-clés ne donne « aucun résultat », le créateur décrit ce qu'il cherche avec ses mots et obtient la séquence, le passage correspondant surligné, avec ses droits validés par l'archiveur et une licence à la séquence.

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
3. **Fiche culturelle à la demande** *(prototype)* : le créateur la demande depuis la fiche séquence (onglet « Contexte »). Elle repère les lieux, personnes et pratiques cités dans la transcription, grâce à un glossaire local de 147 sujets, reconnus aussi en écriture arabe, et affiche pour chacun une phrase de Wikipédia recopiée, avec sa source et le moment où le sujet est cité. Aucun texte n'est généré. Le glossaire a été construit et complété à partir de nos archives de démo : ailleurs, la fiche sera souvent vide. Elle n'est montrée au créateur qu'après validation par l'archiveur, qui relit chaque repère et peut en écarter (ou retirer la fiche) ; la validation est inscrite au journal. Le créateur la télécharge ensuite en PDF : chaque fichier porte un code, inscrit avec son empreinte SHA-256 au journal immuable, et la page publique « Vérifier un document » (lien en bas du site) dit si le document vient bien d'Eterna et s'il est intact. Les documents joints par l'archiveur comme sources restent à faire.

### Usage personnel *(en perspective, pas encore développé)*

Un espace privé, sans partage : l'utilisateur déposerait ses propres vidéos, les nettoierait et obtiendrait leur découpage. Rien ne serait publié ni visible dans la recherche ([PX-06](https://github.com/Ammarieyaaa/eterna/issues/197)).

## La place de l'IA

Chaque brique d'IA répond à l'un des quatre verrous.

| Brique                                  | Rôle                                                                                               | Verrou    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| **Restauration**                        | Nettoie l'image et le son (bruit, netteté, couleurs) sans ajouter de détails qui n'existaient pas. | Qualité   |
| **Transcription**                       | Propose une transcription, puis des sous-titres traduits, tous à relire. La derja reste imparfaite (M-01). | Langue    |
| **Découpage**                           | Coupe une bande en séquences aux changements de plan, aux silences et aux changements de sujet, jamais au milieu d'une phrase (sans reconnaître qui parle). | Recherche |
| **Recherche sémantique**                | Retrouve une séquence à partir d'une description en langage naturel.                               | Recherche |
| **Fiche de droits et fiche culturelle** | Prépare la fiche de droits à partir des informations de l'archive ; l'archiveur valide les droits. Fiche culturelle à la demande du créateur *(prototype)* : repères de Wikipédia recopiés et sourcés, sans texte généré, validés par l'archiveur. | Accès     |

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

### En chiffres

| Angle | Engagement vérifiable dans le prototype |
|---|---|
| **Créateurs** | 100 % des fiches validées par un humain : rien n'est publié sans la signature de l'archiveur. |
| **Droits** | Droits inconnus = séquence bloquée (vue `sequences_visibles` de la base). |
| **Transparence** | 100 % des contenus produits par l'IA étiquetés ; l'original est conservé intact, avec son empreinte. |
| **Données** | Traitement local ; 0 archive utilisée pour entraîner l'IA sans accord séparé. |
| **Planète** | 0,008 à 0,025 kWh par heure d'audio (estimé avec CodeCarbon, M-03) ; chaque archive n'est traitée qu'une seule fois. |
| **Langues** | Français passerelle ; derja et arabe transcrites et sous-titrées par l'IA, à relire ; interface en français, arabe et anglais. |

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
| Sous-titres     | **M2M-100 418M** (CTranslate2), traduction locale                    | Licence MIT, utilisable commercialement ; chrF derja 45,4 (M-04).                  |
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
├── infra/                Base (pgvector), MinIO, Caddy, préparation d'une VM
├── notebooks/            Essais sur les modèles, mesure M-01 (WER derja)
├── scripts/              Mesures M-02 à M-05, archives de démo, sauvegarde, glossaire culturel
├── docs/                 Index : docs/README.md (guide d'utilisation, architecture, éthique, sécurité, mesures…)
├── docker-compose.yml    Pile locale ; docker-compose.prod.yml ajoute Caddy pour la mise en ligne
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
- `MODE_DEMO=true` : sans e-mail configuré, le code de signature s'affiche à l'écran. Les écrans l'annoncent toujours.
- `FLOUCI_*` (facultatif) : paiement Flouci réel en environnement de test ([guide](docs/paiement-flouci.md)). Sans clés, le paiement est simulé, et c'est écrit à l'écran.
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
docker compose run --rm worker python -m pipelines.fiches --telecharger          # titres et descriptions (Qwen2.5-1.5B, 1,1 Go)
```

Le modèle de langue (service `llm`) s'arrête s'il ne trouve pas son fichier : après ce téléchargement, relancez-le avec `docker compose up -d llm`.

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
| Sauvegarder les données de démo (base et fichiers) | `scripts/sauvegarder_demo.sh` (dans `~/sauvegardes/`) |
| Les restaurer | `scripts/restaurer_demo.sh ~/sauvegardes/demo-AAAA-MM-JJ-HHMM` |
| Tout remettre à zéro (efface les données) | `docker compose down -v` |
| Interface avec rechargement à chaud | `docker compose stop web`, puis `cd frontend && npm install && npm run dev` |

### Tests

```bash
cd frontend && npm run lint && npm run typecheck && npm test && npm run build   # interface
```

Les tests de l'API et du worker ont besoin d'une base PostgreSQL de test avec pgvector. Avec la pile lancée, on peut en créer une jetable :

```bash
docker compose exec -T db sh -c 'createdb -U "$POSTGRES_USER" eterna_test && psql -U "$POSTGRES_USER" -d eterna_test -c "CREATE EXTENSION IF NOT EXISTS vector"'
```

puis lancer `python -m pytest -q` dans `backend/` (après `alembic upgrade head`), `python -m pytest -q worker/tests -m "not lent"` et `python -m pytest -q notebooks/tests scripts/tests`, avec `TEST_DATABASE_URL` pointant sur cette base. La CI fait la même chose à chaque pull request, plus le parcours de démo complet dans un navigateur (`.github/workflows/ci.yml`).

### Problèmes fréquents

- **« Port already in use » sur 5432 ou 5433** : un PostgreSQL local occupe le port. Arrêtez-le, ou créez un `docker-compose.override.yml` (non commité) qui retire les ports publiés de `db` (`ports: !reset []`).
- **Docker ne démarre pas** : la virtualisation est désactivée dans le BIOS.

Une mise en ligne sur une VM (HTTPS, pare-feu, déploiement continu) est décrite dans [docs/deploiement.md](docs/deploiement.md). Ce mode d'emploi n'a pas encore été exécuté : pour la finale, la pile tourne sur le portable de l'équipe.

## Mesures

Cinq mesures, faites en local, sur nos archives de démo ou, pour la derja et la traduction, sur des jeux publics annotés. Méthode, machine et procédure :
[docs/mesures.md](docs/mesures.md). Aucun chiffre n'est écrit à la main : chaque résultat
est la sortie d'un script du dépôt.

| N° | Mesure | Résultat | Script |
|---|---|---|---|
| M-01 | WER sur 10 min de derja annotée (TunSwitch) : Whisper / LinTO (intégré derrière un réglage, avantagé par le test) | **82,8 % / 27,1 %** | `notebooks/mesure_wer.py` |
| M-02 | Bonne séquence dans le top 3, sur 20 requêtes écrites à l'avance (par une IA, corpus de 92 séquences) | **12 / 20 (60 %)**, en premier : 6 / 20 | `scripts/mesure_recherche.py` |
| M-03 | Temps et kWh (CodeCarbon) pour 1 h d'audio, sur un portable sans GPU | **17 à 44 min**, 0,008 à 0,025 kWh estimés (deux archives, extrapolé) | `scripts/mesure_cout.py` |
| M-04 | Qualité des sous-titres français (chrF sur 100, jeu public FLORES-200) | derja **45,4**, arabe 53,5, anglais 63,6 (44,6, 53,3 et 63,6 avant les réglages du 23 nov.) | `scripts/mesure_sous_titres.py` |
| M-05 | Titres et descriptions de l'IA : gardés par un relecteur, puis contrôlés (par une IA) | **20 / 20 gardés, dont 12 avec une erreur claire** | `scripts/mesure_titres.py` |

### Les modèles et ce qu'ils valent

Tous tournent en local (règle 5), sous licence ouverte et utilisable commercialement. Justification, modèles écartés et performances publiées : [docs/choix-des-modeles.md](docs/choix-des-modeles.md).

| Rôle | Modèle | Notre résultat | Ce que nous en faisons |
|---|---|---|---|
| Transcription | Whisper small (faster-whisper, int8) | 82,8 % d'erreur par mot sur la derja (M-01) | Chiffres publiés (non mesurés par nous) : 15,0 % d'erreur en français, 30,6 % en arabe (FLEURS) ; pour la derja, LinTO |
| Transcription de la derja | LinTO `linto-asr-ar-tn-0.1` (Vosk) | 27,1 % d'erreur par mot (M-01), sur un test qui lui est favorable | Activé par `LINTO_DERJA=true` ; transcription toujours « non relue » |
| Sous-titres | M2M-100 418M (CTranslate2) | chrF derja 45,4, arabe 53,5, anglais 63,6 (M-04) | Proposés, marqués « à vérifier », corrigés par l'archiveur |
| Recherche par le sens | multilingual-e5-base | Bonne séquence dans le top 3 : 12 / 20 (M-02) | Résultat expliqué (« pourquoi ce résultat ») ; la derja en écriture arabe est encore mal retrouvée |
| Titres et descriptions | Qwen2.5-1.5B-Instruct (llama.cpp) | 12 sur 20 contiennent une erreur claire (M-05) | Seulement proposés, jamais publiés sans l'archiveur |
| Changements de plan | PySceneDetect (pas un modèle d'IA) | non mesuré seul : il entre dans le découpage | Coupe aux plans, aux pauses et aux changements de sujet |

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
- [x] Licences documentaire, réseaux sociaux et éducation (gratuite, valable un an, renouvelable), part de 80 % pour l'archiveur
- [x] Paiement Flouci en environnement de test ; carte, e-DINAR et PayPal simulés
- [x] Interface en français, arabe et anglais (derja, créole haïtien et wolof traduits, à faire relire par des locuteurs avant d'être activés : `frontend/messages/a-relire/`)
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
- [x] Fiche culturelle validée par l'archiveur avant d'être montrée (PX-05)
- [ ] Paiement réel par carte et par e-DINAR *(PX-03, PX-04)*
- [ ] Amazigh, avec ses locuteurs crédités et payés *(en perspective, PX-07)*

## Modèle économique

**Deux revenus, une même promesse** : un abonnement pour les archiveurs *(hypothèse, voir plus bas)* et une commission sur chaque licence. La commission est déjà dans le prototype, sauf le paiement réel en production.

| Licence | Prix | Durée |
|---|---|---|
| Documentaire | fixé par l'archiveur | 2 ans |
| Réseaux sociaux | 45 % du prix documentaire, proposé | 1 an |
| Éducation | gratuite sur justificatif, si l'archiveur l'autorise au dépôt | 1 an, renouvelable |

- **Partage 80 / 20.** L'archiveur reçoit 80 % de chaque licence, Eterna garde 20 %. Le partage est affiché au créateur avant le paiement et à l'archiveur dans ses revenus (règle 11).
- **Un prix proposé, jamais imposé.** Une formule transparente propose un prix selon la durée, l'époque et le nombre de séquences proches (de 15 à 47 DT pour une séquence documentaire) ; l'archiveur l'accepte ou le change, puis le valide.
- **Paiement.** Flouci par défaut (page de paiement hébergée par Flouci : aucun numéro de carte ne passe par Eterna), en environnement de test pour l'instant. Les virements aux archiveurs sont simulés en démo.
- **À tester** *(en perspective)* : un abonnement pour les archiveurs et une offre pour les institutions ([PX-09](https://github.com/Ammarieyaaa/eterna/issues/200)), des étudiants rémunérés pour relire les transcriptions et les sous-titres, là où l'IA se trompe le plus ([PX-10](https://github.com/Ammarieyaaa/eterna/issues/201)).

**Abonnement des archiveurs : hypothèse, pas encore dans le prototype.** Ce sont les paliers présentés au pitch ; ils restent à valider avec de vrais archiveurs ([PX-09](https://github.com/Ammarieyaaa/eterna/issues/200)).

| Archiveur | Abonnement envisagé |
|---|---|
| Petit fonds, famille | 500 TND par an |
| Radio, télévision régionale | 2 000 TND par an |
| Institution | 3 000 à 8 000 TND par an |

L'abonnement couvrirait la préparation par l'IA (dépôt, transcription, indexation) ; la commission sur les licences reste de 20 %, et l'éducation reste gratuite sur justificatif.

### Le modèle en un regard (Business Model Canvas)

| Bloc | Contenu |
|---|---|
| **Partenaires clés** | OIF ; ISAMM ; fonds d'archives (INA, Télévision tunisienne) ; écoles et festivals |
| **Activités clés** | Préparer les archives, tenir le catalogue, valider les droits |
| **Ressources clés** | Briques d'IA open source, archives partenaires, correcteurs jeunes rémunérés *(à tester, PX-10)* |
| **Proposition de valeur** | Créateur : des jours de visionnage remplacés par une recherche, des droits clairs. Archiveur : un fonds valorisé et rémunéré. Culture : la derja cherchable *(transcription à relire)*, l'amazigh en perspective avec ses locuteurs |
| **Relation clients** | Accompagnement des premiers archiveurs ; catalogue en partie gratuit pour les étudiants |
| **Canaux** | Plateforme web ; écoles et festivals de cinéma ; réseaux : « une archive par semaine » |
| **Segments** | Archiveurs : familles, collectionneurs, radios et télés régionales, institutions. Créateurs : documentaristes, productions, médias, YouTube / Reels |
| **Structure de coûts** | IA open source locale : chaque archive n'est traitée qu'une seule fois. Principal coût : le stockage |
| **Revenus** | 80 % archiveur, 20 % Eterna sur chaque licence ; abonnements des archiveurs ; éducation gratuite sur justificatif |

### Une croissance par étapes (prévisionnel)

Projection de l'équipe, présentée au pitch : ce sont des hypothèses, pas des résultats.

| | An 1 : validation | An 2 : réplication | An 3 : extension |
|---|---|---|---|
| Chiffre d'affaires | 5 850 TND | 24 160 TND | 53 100 TND |
| Résultat net | −1 840 TND | +9 660 TND | +28 400 TND |
| Partenariats visés | 1 institution pilote en Tunisie (ISAMM, Télévision tunisienne) | Maroc et Algérie, 6 institutions au Maghreb (INA France, SNRT Maroc) | Expansion dans la francophonie (OIF, FESPACO, INA) |

## Impact et francophonie

**Une mémoire qui réunit les peuples.** Le français n'est pas qu'une langue de travail : c'est le fil qui relie Dakar, Tunis, Montréal et Paris autour d'une même mémoire audiovisuelle.

| Étape | Ambition |
|---|---|
| **Tunisie** | ETT, ERT : rendre la mémoire de la télévision tunisienne cherchable |
| **Maghreb** | Six institutions au Maroc et en Algérie sur une même infrastructure |
| **Francophonie** | OIF, FESPACO, INA : une séquence trouvée à Tunis enrichit un film à Montréal |

En cohérence avec les objectifs de développement durable :

- **ODD 4, éducation de qualité** : accès gratuit sur justificatif pour étudiants, chercheurs et enseignants, quand l'archiveur l'autorise.
- **ODD 11, patrimoine culturel** : archives restaurées sans rien inventer, indexées et cherchables.
- **ODD 16, droits et transparence** : droits inconnus = séquence bloquée ; aucune archive n'entraîne l'IA sans accord séparé.

## Limites

Nos limites, nous les avons anticipées :

| Risque | Notre garde-fou | Limite assumée |
|---|---|---|
| Transcription derja imparfaite | L'archiveur corrige avant publication | 27 % d'erreurs sur 110 extraits testés (M-01) |
| Fiche mal interprétée | Sources citées obligatoires | Un contexte historique peut échapper au modèle local |
| Personnes filmées jamais consultées | L'archiveur signe : sans signature, rien n'est publié | Le consentement rétroactif reste difficile |

Dans le détail :

- **La derja reste imparfaite** : 27,1 % d'erreur par mot avec LinTO sur un test qui lui est favorable (82,8 % avec Whisper, sans `LINTO_DERJA`), et sa traduction est faible (M-04). Tout est à relire. Les sous-titres non relus sont signalés comme tels.
- **Les titres et descriptions de l'IA peuvent être faux tout en paraissant justes** (M-05) : la signature ne suffit pas à l'empêcher.
- **La recherche trouve la bonne séquence dans le top 3 trois fois sur cinq** (12 / 20, M-02), sur des requêtes écrites par une IA et un petit corpus. Une requête en derja en écriture arabe est encore mal retrouvée.
- **Les mesures sont petites** : 20 requêtes, 10 minutes de derja, deux archives pour le coût. Elles donnent un ordre de grandeur, pas une garantie ; une référence de derja tirée de nos propres témoignages reste à faire.
- **La sécurité a été auditée par un assistant d'IA** (deux audits, attaques rejouées en tests), pas encore par un test d'intrusion indépendant.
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
- Webmanagercenter, transfert des archives de Gammarth vers la Bibliothèque nationale, 6 janvier 2024.
- Webmanagercenter, « Archives audiovisuelles : des trésors menacés », 23 août 2011.
- Archives nationales de Tunisie, bilan de numérisation, avril 2026.
- Journal of Information Sciences, étude sur l'IA et les archives de la télévision tunisienne, juillet 2025.
- LinTO, jeux de données pour la reconnaissance vocale du dialecte tunisien, arXiv, 2025.
- UNESCO et IASA, Magnetic Tape Alert Project.

## Licence

© 2026 Équipe TV5. Tous droits réservés. Projet réalisé dans le cadre du hackathon IA Éthique 360 (JE INSAT × OIF). Voir [LICENSE](LICENSE).
