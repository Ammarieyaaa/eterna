# Eterna

**Restaurer, comprendre et retrouver les archives audiovisuelles, de manière éthique.**

Eterna est une plateforme qui restaure les archives vidéo sans rien inventer, les sous-titre (derja comprise) et les découpe en séquences que les créateurs retrouvent par une simple recherche. L'archiveur fixe les conditions d'accès et est rémunéré ; le créateur obtient la séquence exacte, comprise et utilisable en règle.

> Projet présenté au hackathon **IA Éthique 360** (5ᵉ édition), organisé par la Junior Entreprise INSAT et l'Organisation internationale de la Francophonie.
> Sous-thématique : l'intégration de l'intelligence artificielle dans l'industrie audiovisuelle à vocation culturelle.

**État du dépôt : en cours de développement.** L'architecture et le squelette du code sont posés ; les fonctionnalités sont en construction. Voir la [feuille de route](#feuille-de-route).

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
3. **Sous-titres** en français, en arabe et en derja.
4. **Découpage automatique** des longues archives en séquences.
5. **Conditions d'accès** choisies par l'archiveur : gratuit, payant ou non partagé.

### Pour le créateur

Réalisateurs, documentaristes, monteurs, journalistes, vidéastes.

1. **Recherche sémantique** : il décrit ce qu'il cherche et reçoit les séquences correspondantes, sans visionner des heures de bandes.
2. **Obtention de la séquence**, payante ou gratuite selon le choix de l'archiveur.
3. **Fiche culturelle à la demande**, qui explique ce qui se passe dans la vidéo, sources à l'appui.

### Usage personnel

Un espace privé, sans partage : l'utilisateur dépose ses propres vidéos, les nettoie et obtient leur découpage. Rien n'est publié ni visible dans la recherche.

## La place de l'IA

Chaque brique d'IA répond à l'un des quatre verrous.

| Brique                                  | Rôle                                                                                               | Verrou    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- | --------- |
| **Restauration**                        | Nettoie l'image et le son (bruit, netteté, couleurs) sans ajouter de détails qui n'existaient pas. | Qualité   |
| **Transcription**                       | Écrit ce qui est dit en derja, en arabe ou en français, puis le traduit en sous-titres.            | Langue    |
| **Découpage**                           | Repère qui parle, de quoi, où et quand, pour transformer une bande en séquences.                   | Recherche |
| **Recherche sémantique**                | Retrouve une séquence à partir d'une description en langage naturel.                               | Recherche |
| **Fiche de droits et fiche culturelle** | Prépare les fiches à partir des informations de l'archive ; l'archiveur valide les droits.         | Accès     |

L'IA prépare la matière. Le créateur fait l'œuvre, et l'archiveur décide de l'accès.

## Démarche éthique à 360°

### Nos règles

1. **On ne clone jamais la voix d'un témoin.** Sous-titres par défaut.
2. **L'original n'est jamais modifié.** Restauration et sous-titres sont des couches séparées, toujours signalées « IA ».
3. **Droits inconnus, séquence bloquée.** C'est le réglage par défaut.
4. **Le contexte est toujours sourcé, jamais inventé.** Sans source, la fiche culturelle ne dit rien.
5. **Traitement en local.** Les archives ne partent chez aucun fournisseur d'IA tiers et ne servent jamais à entraîner un modèle sans accord.

### Les six angles

| Angle                   | Notre réponse                                                               | Risque et atténuation                                                              |
| ----------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Créateurs**           | L'IA fournit la matière ; les choix artistiques restent humains.            | Doublage par IA au détriment des doubleurs : sous-titres par défaut.               |
| **Droits**              | L'archiveur fixe les conditions ; chaque obtention est tracée.              | Archiveur sans tous les droits : séquence non partagée tant que le doute subsiste. |
| **Données**             | Les archives appartiennent à l'archiveur ; aucun entraînement sans accord.  | Fuite de vidéos privées : espace personnel isolé, jamais indexé.                   |
| **Cultures et langues** | La derja, l'arabe et l'amazigh deviennent cherchables et sous-titrés.       | Erreurs de transcription : correction humaine, mention « non relu ».               |
| **Transparence**        | Restauration et sous-titres signalés « IA » ; original toujours accessible. | Fiche culturelle inventée : sources citées, sinon rien.                            |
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
    W --> D[Découpage<br/>scènes + locuteurs]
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
| Restauration    | **FFmpeg** (débruitage, désentrelacement, stabilisation, couleurs)   | Traitements classiques, qui n'inventent pas de détails.                            |
| Transcription   | **faster-whisper**, avec un modèle adapté au tunisien                | Exécution locale ; la derja demande un modèle affiné.                              |
| Découpage       | **PySceneDetect** + segmentation par locuteur                        | Coupes visuelles et changements de voix.                                           |
| Recherche       | **Embeddings multilingues** (famille E5 ou BGE-M3)                   | Une requête en français retrouve un passage en arabe.                              |
| Fiches          | **Modèle de langue local** (via Ollama), avec citations obligatoires | Aucune donnée ne sort de la machine.                                               |
| Déploiement     | **Docker Compose**                                                   | Une commande pour lancer toute la pile.                                            |

## Sécurité

- **Comptes et rôles.** Trois rôles (archiveur, créateur, administrateur). Mots de passe hachés avec Argon2, session par cookie `HttpOnly`, `Secure`, `SameSite`.
- **Contrôle d'accès.** Chaque requête vérifie le rôle et la propriété de la ressource. L'espace personnel est isolé et exclu de l'index de recherche.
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

> Le projet est en construction. La pile Docker n'a pas encore été testée de bout en bout, et la plupart des routes ne sont pas écrites.

Prérequis : Docker et Docker Compose, Node.js pour l'interface.

```bash
cp .env.example .env
```

Remplacez les valeurs d'exemple dans `.env`, puis lancez les services :

```bash
docker compose up --build
```

- Interface : http://localhost:3000 (l'API est jointe à travers `/api/…`)
- API : http://localhost:8000 (documentation sur `/docs`, état sur `/health`)
- Console MinIO : http://localhost:9001

Pour travailler sur l'interface sans reconstruire son image (rechargement à chaud), lancez-la à part, les autres services restant dans Docker :

```bash
cd frontend && npm install && npm run dev
```

Elle s'ouvre aussi sur http://localhost:3000 (arrêter le service `web` avant : `docker compose stop web`).

## Mesures

Trois mesures, faites sur nos propres données, en local. Méthode, machine et procédure :
[docs/mesures.md](docs/mesures.md). Aucun chiffre n'est écrit à la main : chaque résultat
est la sortie d'un script du dépôt.

| Mesure | Résultat | Script |
|---|---|---|
| WER sur 5 min de derja : Whisper / LinTO tunisien | à mesurer | `notebooks/mesure_wer.py` |
| Bonne séquence dans le top 3, sur 20 requêtes écrites à l'avance | à mesurer | `scripts/mesure_recherche.py` |
| Temps et kWh (CodeCarbon) pour 1 h d'audio | à mesurer | `scripts/mesure_cout.py` |

## Feuille de route

- [x] Problème formulé, verrous identifiés
- [x] Sondage rédigé et publié
- [x] Architecture et stack choisies
- [x] Palette et maquette de l'écran de recherche
- [x] Squelette du dépôt
- [ ] Entretiens de terrain et dépouillement du sondage
- [ ] Dépôt d'une archive et stockage de l'original
- [ ] Transcription et sous-titres (français, arabe, derja)
- [ ] Découpage en séquences
- [ ] Recherche sémantique
- [ ] Restauration de l'image et du son
- [ ] Fiche de droits et conditions d'accès
- [ ] Fiche culturelle sourcée
- [ ] Espace personnel
- [ ] Démonstration de bout en bout

## Limites

- **La transcription de la derja reste imparfaite.** Les sous-titres non relus sont signalés comme tels.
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
