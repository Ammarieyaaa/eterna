# Déploiement de la démo

> **État au 24 novembre 2026 : mode d'emploi prêt, jamais exécuté.** Aucune VM n'a été
> créée (Azure for Students n'était pas disponible pour nous, et nous n'avons pas loué de
> serveur). Pour la finale, la pile tourne sur le portable de l'équipe, comme dans le
> [Démarrage](../README.md#démarrage). Le workflow `cd.yml` ne déploie donc rien tant
> qu'aucune VM n'est configurée.

Mode d'emploi de la VM qui héberge le prototype pour le jury (ticket CD-01). Le workflow
`.github/workflows/cd.yml` (ticket CD-02) met ensuite cette VM à jour à chaque fusion sur `main`.

Règle 5 : tout tourne sur cette VM. Aucune archive n'est envoyée à un fournisseur d'IA tiers.

## La VM en bref

| | |
|---|---|
| Système | Ubuntu 24.04 LTS |
| Taille | 2 vCPU, 8 Go de RAM, 64 Go de disque (Azure for Students : B2ms) |
| Nom DNS | `<nom>.<région>.cloudapp.azure.com` (Azure : « DNS name label ») |
| Ports ouverts sur internet | **22** (SSH), **80** et **443** (HTTPS), rien d'autre |
| Utilisateur de déploiement | `deploiement` (groupe `docker`, pas de sudo) |
| Dossier de l'application | `/opt/eterna` (le dépôt cloné) |
| Secrets | `/opt/eterna/.env`, droits `600`, **jamais dans git** |
| Entrée web | Caddy : certificat HTTPS automatique, `/api/*` vers l'API, le reste vers l'interface |

Les autres services (base, Redis, MinIO, API, interface) ne sont joignables que depuis la VM :
`docker-compose.yml` les lie à `127.0.0.1`.

## 1. Créer la VM (à la main, une fois)

1. Azure → *Créer une machine virtuelle* : Ubuntu Server 24.04 LTS, taille B2ms, disque 64 Go.
2. **Authentification : clé SSH publique** (pas de mot de passe). Le script refuse de continuer
   sans clé, pour ne pas vous enfermer dehors.
3. Réseau : groupe de sécurité réseau avec **seulement 22, 80 et 443 en entrée**.
4. Adresse IP publique : *DNS name label* (par exemple `eterna-tv5`), ce qui donne
   `eterna-tv5.<région>.cloudapp.azure.com`. Gardez ce nom : c'est le `DOMAINE` plus bas.

## 2. Préparer la VM avec le script

Depuis votre poste, copiez le script et lancez-le (`azureuser` : l'utilisateur créé avec la VM) :

```bash
scp infra/deploiement/preparer-vm.sh azureuser@<domaine>:
ssh azureuser@<domaine> "sudo bash preparer-vm.sh --cle-publique \"$(cat eterna_actions.pub)\""
```

Le script est **relançable sans risque** : chaque étape regarde ce qui est déjà fait. Il :

- met le système à jour et active les mises à jour de sécurité automatiques ;
- installe Docker Engine et le plugin compose depuis le dépôt officiel de Docker ;
- crée l'utilisateur `deploiement` (groupe `docker`, sans sudo) ;
- règle le pare-feu `ufw` : 22, 80, 443 ;
- désactive la connexion SSH par mot de passe (fichier `/etc/ssh/sshd_config.d/00-eterna.conf`) ;
- crée `/opt/eterna` ;
- crée la clé de déploiement `~deploiement/.ssh/eterna_depot` et l'écrit dans `~/.ssh/config`.

`--cle-publique` est facultatif : il ajoute la clé publique de GitHub Actions (étape 3) aux clés
autorisées de `deploiement`. Vous pouvez aussi la coller vous-même dans
`/home/deploiement/.ssh/authorized_keys`.

> Docker ouvre lui-même les ports qu'il publie, **sans passer par ufw**. La sécurité tient donc
> aussi au fichier compose : seul Caddy (80 et 443) est publié sur toutes les interfaces. Ne
> changez pas un `127.0.0.1:` en `0.0.0.0:` sans y penser.
>
> Être dans le groupe `docker` revient à avoir les droits de root sur la VM. La clé SSH de
> `deploiement` ne doit servir qu'à GitHub Actions et aux membres de confiance.

## 3. Clé SSH pour GitHub Actions

Sur **votre poste** (pas sur la VM) :

```bash
ssh-keygen -t ed25519 -f eterna_actions -N ""
```

- La clé **publique** (`eterna_actions.pub`) va dans `~deploiement/.ssh/authorized_keys`
  (option `--cle-publique` du script ci-dessus).
- La clé **privée** (`eterna_actions`) sert au ticket CD-02 : elle deviendra le secret
  `DEMO_CLE_SSH` de GitHub. Ne la commitez pas, ne l'envoyez pas par message ; supprimez-la
  de votre poste une fois le secret créé.

## 4. Cloner le dépôt (clé de déploiement en lecture seule)

À la fin, le script affiche la clé publique de déploiement. Sinon :
`sudo cat /home/deploiement/.ssh/eterna_depot.pub`.

1. GitHub → dépôt → *Settings* → *Deploy keys* → *Add deploy key*. Collez la clé,
   **laissez « Allow write access » décoché** : la VM ne peut que lire.
2. Sur la VM :

```bash
ssh deploiement@<domaine>
git clone git@github.com:Ammarieyaaa/eterna.git /opt/eterna
```

## 5. Créer le `.env` de la VM

Toujours sur la VM, dans `/opt/eterna`. Ces commandes créent le fichier avec des secrets
générés au hasard, et **refusent d'écraser un `.env` existant** :

```bash
cd /opt/eterna
DOMAINE="<nom DNS de la VM>"     # par exemple eterna-tv5.francecentral.cloudapp.azure.com
[ ! -e .env ] || { echo "Un .env existe déjà : ne l'écrasez pas." >&2; exit 1; }
install -m 600 .env.example .env
mdp_db="$(openssl rand -hex 32)"
mdp_minio="$(openssl rand -hex 32)"
cle="$(openssl rand -base64 32)"
sed -i \
  -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=${mdp_db}|" \
  -e "s|^DATABASE_URL=.*|DATABASE_URL=postgresql+psycopg://eterna:${mdp_db}@db:5432/eterna|" \
  -e "s|^MINIO_ROOT_PASSWORD=.*|MINIO_ROOT_PASSWORD=${mdp_minio}|" \
  -e "s|^SECRET_KEY=.*|SECRET_KEY=${cle}|" \
  -e "s|^DOMAINE=.*|DOMAINE=${DOMAINE}|" \
  -e "s|^ORIGINES_AUTORISEES=.*|ORIGINES_AUTORISEES=https://${DOMAINE}|" \
  -e "s|^MODE_DEMO=.*|MODE_DEMO=true|" \
  .env
```

Pourquoi `openssl rand -hex 32` pour les mots de passe : celui de la base est aussi écrit dans
`DATABASE_URL`, où `/`, `+` et `=` (présents dans le base64) casseraient l'adresse. `-hex` donne
256 bits sans ces caractères.

> **Ne changez plus `POSTGRES_PASSWORD` après le premier lancement.** PostgreSQL ne lit ce mot de
> passe qu'à la création du volume : un `.env` modifié ensuite ne correspondrait plus à la base.
> Pour tout repartir de zéro (la démo perd alors ses données) : `docker compose down -v`.

`MODE_DEMO=true` : le code de signature est affiché à l'écran au lieu d'être envoyé par SMS.
Pour montrer des comptes de démonstration, ajoutez `DEMO_MOT_DE_PASSE=<mot de passe>` dans `.env`
(et `DEMO_MOT_DE_PASSE_EQUIPE=<autre mot de passe>` pour le compte de l'équipe, sinon il est
tiré au hasard et affiché une fois), puis lancez `docker compose exec api python -m app.seed`.

En ligne (`COOKIE_SECURE=true`), l'API refuse de démarrer sans `SECRET_KEY` d'au moins
32 caractères.

## 6. Premier lancement

```bash
cd /opt/eterna
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

La première construction des images est longue (plusieurs minutes). Ensuite :

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl -fsS https://<domaine>/api/health        # {"statut":"ok"}
```

Caddy obtient le certificat HTTPS tout seul : le nom DNS doit pointer sur la VM et les ports
80 et 443 être ouverts. Si le certificat tarde : `docker compose logs caddy`.

## Vérifier la VM

Depuis votre poste :

```bash
curl -fsS https://<domaine>/api/health                     # {"statut":"ok"}, certificat valide
nmap -Pn <domaine>                                          # 22, 80 et 443 seulement
ssh -o PubkeyAuthentication=no -o PreferredAuthentications=password deploiement@<domaine>
                                                            # refusé : « Permission denied (publickey) »
```

Sur la VM : `sudo sshd -T | grep -i passwordauthentication` doit afficher `passwordauthentication no`,
et `sudo ufw status` ne doit lister que 22, 80 et 443.

## Déploiement continu (CD-02)

Une fois la VM prête (étapes 1 à 6), chaque fusion sur `main` est déployée seule, après une CI
verte (`.github/workflows/cd.yml`). Pour l'activer, la personne qui a la VM et la clé privée de
l'étape 3 lance **une fois**, depuis son poste :

```bash
scripts/configurer_cd.sh --hote <IP ou domaine> --domaine <domaine> --cle ./eterna_actions
```

Le script :

- affiche l'empreinte SSH de la VM et **attend que vous la compariez** à celle de la VM
  (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`), contre une interception ;
- crée les variables `DEMO_HOTE`, `DEMO_UTILISATEUR`, `DEMO_DOMAINE` ;
- crée l'environnement `demo` et ses secrets `DEMO_CLE_SSH` (lue par `gh` sur votre poste, jamais
  affichée) et `DEMO_EMPREINTE_SSH`.

Supprimez ensuite la clé privée de votre poste (`shred -u eterna_actions`). Premier déploiement
et vérification :

```bash
gh workflow run CD && gh run watch
curl -fsS https://<domaine>/api/health
```

Le test de fumée du workflow échoue (rouge) si l'API ne répond pas **ou** si l'interface ne
répond pas en 2xx/3xx, avec la commande de retour arrière dans le message. Les poids des modèles ne
sont pas déployés par le workflow : préchargez-les une fois dans le volume `modeles` (commandes
`--telecharger` des pipelines).

## Au quotidien

Toutes les commandes se lancent dans `/opt/eterna`. Pour les raccourcir :
`alias eterna='docker compose -f docker-compose.yml -f docker-compose.prod.yml'`.

| Je veux… | Commande |
|---|---|
| Relancer la pile (après un `git pull`, un changement de `.env`) | `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build` |
| Voir l'état | `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps` |
| Lire les journaux d'un service | `docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail 100 -f api` |
| Redémarrer un service | `docker compose -f docker-compose.yml -f docker-compose.prod.yml restart api` |
| Voir quel commit tourne | `cat /opt/eterna/.version-deployee` (écrit par le workflow CD) ou `git rev-parse HEAD` |

Les services ont `restart: unless-stopped` : ils repartent seuls après un redémarrage de la VM.

## Revenir en arrière

Le déploiement est un commit précis. Pour revenir à un commit qui marchait :

- **Depuis GitHub** (ticket CD-02) : `gh workflow run CD -f ref=<sha>`.
- **À la main**, sur la VM :

```bash
cd /opt/eterna
git fetch --depth 1 origin <sha>
git checkout --force --detach FETCH_HEAD
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Un retour arrière ne défait **pas** les migrations de la base. Si le commit abandonné en avait
ajouté une, voir `docker compose exec api alembic history` avant de revenir plus loin, ou
restaurez la sauvegarde faite juste avant la mise à jour.

## Sauvegarder la base

Sauvegardez avant tout déploiement risqué et avant la démo. Les fichiers restent sur la VM,
dans le dossier de l'utilisateur `deploiement`, jamais dans le dépôt :

```bash
mkdir -p ~/sauvegardes && cd /opt/eterna
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > ~/sauvegardes/eterna-$(date +%F-%H%M).dump
ls -lh ~/sauvegardes
```

Restaurer (remplace le contenu de la base) :

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T db \
  sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < ~/sauvegardes/<fichier>.dump
```

Les vidéos originales ne sont pas dans la base : elles sont dans le volume MinIO. Pour les copier
(le nom du volume se lit avec `docker volume ls`, souvent `eterna_minio_data`) :

```bash
docker run --rm -v eterna_minio_data:/data:ro -v ~/sauvegardes:/sauvegarde alpine \
  tar czf /sauvegarde/minio-$(date +%F-%H%M).tgz -C /data .
```

Copiez ensuite les sauvegardes hors de la VM (`scp`), la VM étant elle-même le point de défaillance.

## Archives de démo (CD-03)

La démo ne dépend jamais d'un calcul en direct : les témoignages sont traités **à l'avance** sur
la VM, puis **vérifiés et signés dans l'interface** par un membre de l'équipe (règle 9 : le
script ne signe rien).

### 1. Le dossier de démo, hors du dépôt

Sur la VM, dans le dossier de `deploiement` (jamais dans `/opt/eterna`) :

```
~/eterna-demo/
├── demo.json
├── documentaliste-en-chef.mp4
└── chercheur.mp4
```

`demo.json` (le format complet est en tête de `scripts/charger_demo.py`) :

```json
{"archives": [{
  "fichier": "documentaliste-en-chef.mp4",
  "titre": "Entretien avec un documentaliste en chef",
  "annee": 2026, "lieu": "Tunis, Tunisie", "langues": ["derja", "fr"],
  "description": "Entretien sur les archives audiovisuelles tunisiennes.",
  "intervenant": "Un documentaliste en chef",
  "accord_ecrit": true
}]}
```

**Seuls les enregistrements faits avec l'accord écrit de l'intervenant** sont chargés : le script
refuse tout le lot si une entrée n'a pas `"accord_ecrit": true` (`false`, `"true"`, `1` ou une
clé absente sont refusés). Gardez les accords signés avec la sauvegarde, hors du dépôt.

### 2. Charger

Les modèles doivent être dans le volume `modeles` (Whisper, E5, M2M-100 : voir les commandes
`--telecharger` de chaque pipeline). Puis, sur la VM, dans `/opt/eterna` :

```bash
python3 scripts/charger_demo.py --verifier                 # contrôle demo.json, n'envoie rien
set -a; . ./.env; set +a                                   # DEMO_MOT_DE_PASSE, MODE_DEMO
python3 scripts/charger_demo.py --url http://localhost:8000
```

Le script se connecte avec le compte archiveur de démo (`DEMO_ARCHIVEUR_EMAIL`, par défaut celui
de `python -m app.seed`), envoie chaque archive à `POST /archives` et suit sa préparation jusqu'à
« à vérifier ». **Relancer ne crée pas de doublon** : une archive déjà déposée (même titre) est
seulement suivie.

### 3. Vérifier et signer dans l'interface

Connecté comme archiveur : *Mes archives* → *Vérifier*, puis séquences (C5), titres (C6),
sous-titres (C7), droits (C8), prix (C9) et **signature (C10)** avec le code de démonstration.
Vérifiez ensuite la requête de démo :

```bash
curl -fsS 'https://<domaine>/api/recherche?q=un+archiviste+qui+explique+pourquoi+des+recherches+sont+abandonn%C3%A9es' \
  | python3 -c "import json,sys; r=json.load(sys.stdin)['resultats'][0]; print(r['titre'], '|', r['phrase'], '|', r['mots_communs'])"
```

La séquence du documentaliste en chef doit sortir en premier, avec ses mots en commun.

### 4. Sauvegarder la démo prête, la restaurer en moins de 5 minutes

Une fois tout signé :

```bash
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml" \
  scripts/sauvegarder_demo.sh                 # → ~/sauvegardes/demo-AAAA-MM-JJ-HHMM
scp -r deploiement@<domaine>:sauvegardes/demo-* .   # une copie hors de la VM
```

Le dossier contient `base.dump` (PostgreSQL), `minio.tgz` (originaux et couches dérivées) et
`SHA256SUMS`, lisibles par vous seul (données personnelles).

Si la démo est abîmée (archive supprimée, mauvaise manipulation devant le jury) :

```bash
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml" \
  scripts/restaurer_demo.sh ~/sauvegardes/demo-AAAA-MM-JJ-HHMM
```

Le script vérifie les empreintes, demande confirmation (`CONFIRMER=oui` pour l'éviter), arrête
l'API, le worker et l'interface, recrée la base (le journal immuable, règle 12, interdit de la
vider ligne à ligne : le schéma est recréé puis restauré), remplace les fichiers MinIO, relance
tout et affiche la durée. **Essai sur la pile locale : 14 s**, puis chaîne du journal intacte,
recherche et vignettes servies.

> **Images à jour avant de restaurer.** Si la base sauvegardée a une migration plus récente que
> l'image de l'API, l'API refuse de démarrer (`Can't locate revision '000N'`). Reconstruisez les
> images (`git pull` puis `docker compose … build`) avant de restaurer.

## Limites connues

- **Liens signés de MinIO : réglé.** Caddy relaie `/derives/*` et `/originaux/*` vers MinIO, en
  lecture seule (`GET`, `HEAD` ; toute écriture → 405), et `docker-compose.prod.yml` fait signer
  l'API pour `https://<domaine>` (`S3_ENDPOINT_PUBLIC`). Caddy transmet le `Host` d'origine, donc
  la signature reste valable ; les buckets restent privés : sans signature valide et non expirée,
  MinIO répond 403. La console et l'API d'administration de MinIO ne sont **pas** relayées.
  Vérifier sur la VM : une vignette s'affiche dans la recherche, et
  `curl -sI https://<domaine>/derives/` répond `403`.
- **Base de départ vide.** Aucune archive n'est chargée par ce ticket : voir CD-03.
