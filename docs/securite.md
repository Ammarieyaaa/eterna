# Sécurité

Les mesures prévues sont listées dans le [README](../README.md#sécurité). Ce fichier suit leur mise en place.

| Mesure | État |
|---|---|
| Secrets hors du dépôt (`.env` ignoré) | Fait |
| CORS restreint à l'interface | Fait |
| Conteneurs exécutés sans droits administrateur | Fait |
| Ports ouverts uniquement en local | Fait |
| Hachage Argon2 et sessions par cookie | Fait |
| Contrôle des rôles et de la propriété | Fait |
| Vérification des fichiers envoyés (type lu dans les octets, taille, ffprobe) | Fait |
| Liens signés à durée courte (5 min) | Fait |
| Limitation du débit | Fait |
| Journal inaltérable (chaîne d'empreintes, ajout seul) | Fait |

## Audit de sécurité (19 novembre 2026)

Méthode : [security-audit-skill](https://github.com/cloudflare/security-audit-skill) de Cloudflare,
profil rapide, sur tout le dépôt (API, worker, interface, Docker, Caddy, CI/CD). Quatre revues
parallèles : authentification, isolement des données et des rôles, fichiers et médias, interface et
déploiement. Revue du code source seulement : aucun environnement isolé n'était disponible pour
rejouer les attaques, chaque point est donc **à confirmer** en conditions réelles, mais tous ont été
corrigés par précaution.

### Ce qui tient (vérifié dans le code)

- Aucun accès croisé : un archiveur ne voit et ne modifie que ses archives et séquences, un créateur
  que ses licences, factures, téléchargements et favoris ; l'équipe passe par le code A4.
- La vue `sequences_visibles` est la seule source de la recherche, des fiches, des sous-titres et des
  licences (règles 1 et 10).
- Rien ne publie en dehors de la signature ; un archiveur non vérifié ne peut pas signer.
- Prix et partage 70/30 calculés par le serveur, en millimes ; paiement verrouillé (`FOR UPDATE`).
- Journal en ajout seul (déclencheur SQL), chaîne d'empreintes vérifiable.
- Aucune injection : SQL paramétré, ffmpeg appelé sans shell, React échappe tous les textes, PDF
  échappés.

### Corrigé (PR SEC-01)

| Problème | Risque | Correction |
|---|---|---|
| Document de vérification d'un archiveur gardé avec l'extension choisie par l'envoyeur, ouvert par l'équipe sur le même domaine | Un fichier HTML/SVG déguisé en PDF aurait pu exécuter un script dans la session d'un membre de l'équipe | Type lu dans les premiers octets (PDF, JPEG, PNG), extension et type fixés par le serveur, lien au type imposé, CSP « aucun script » sur les fichiers stockés |
| `?suite=` après la connexion acceptait `/\site.com` | Redirection vers un faux site après connexion (hameçonnage) | `suiteInterne` : seul un chemin du site est accepté (tests) |
| Même mot de passe pour les trois comptes de démo, code A4 affiché en mode démo | Le mot de passe donné au jury ouvrait l'espace de l'équipe | Mot de passe d'équipe distinct (`DEMO_MOT_DE_PASSE_EQUIPE`, ou tiré au hasard) |
| Limite de débit derrière Caddy | Tous les visiteurs comptés comme un seul : 6 essais bloquaient la connexion de tout le monde | `--proxy-headers` et `FORWARDED_ALLOW_IPS` en production |
| Après une recoupe, l'aperçu de la première moitié couvrait encore la seconde | Une moitié bloquée (retrait, accord refusé) restait visible dans l'aperçu public de l'autre | Aperçu et vignette effacés à la recoupe, refaits par le worker aux nouvelles bornes |
| Marge de 5 s du téléchargement | Pouvait livrer quelques secondes d'une séquence voisine bloquée ou supprimée | La marge s'arrête là où plus aucune séquence visible ne couvre le temps |
| Pièce d'identité « supprimée » dans un bucket versionné | Les octets restaient en version ancienne | Chaque version de la clé est effacée |
| Formulaires d'accord sans limite de taille | Remplissage du stockage | 10 Mo par formulaire, 4 Go par requête dans Caddy |
| ffmpeg/ffprobe sur un média déposé | Une liste de lecture cachée dans un `.mp4` pouvait ouvrir une adresse réseau interne | `-protocol_whitelist file` sur chaque appel |
| Déploiement continu déclenché par la CI d'une PR venant d'un fork nommé `main` | Code non relu exécuté sur la VM | CD seulement pour un `push` sur ce dépôt |
| `SECRET_KEY` vide accepté | Codes de signature hachés avec une clé vide | Démarrage refusé en ligne sans clé de 32 caractères |
| Export CSV | Formules commençant par tabulation ou retour chariot | Neutralisées comme `= + - @` |
| Suppression d'un compte | Pièce de vérification et RIB gardés | Effacés avec le compte |

### Les 6 points restants de cet audit

Corrigés le 22 novembre (PX-12), avec un test chacun : voir ci-dessous.

## Second audit (22 novembre 2026, PX-12)

Méthode : relecture du code par un assistant d'IA sur la version de la finale (sept PR
réunies) : authentification, rôles et propriété, paiement, retraits, fichiers, Docker, CI ;
`npm audit` et `pip-audit` ; recherche de secrets dans tout l'historique Git. Les attaques
sont rejouées dans des tests. Ce n'est **pas un test d'intrusion**, et il n'a pas été fait
par un spécialiste indépendant.

### Les 6 points du 19 novembre

| Point | Correction | Preuve |
|---|---|---|
| Redis sans mot de passe | `REDIS_PASSWORD` (obligatoire en ligne), réseau `donnees` hors de portée de l'interface | `test_compose_securite.py`, essai sur un conteneur |
| Modèle local joignable par tous | Réseau `modele` sans internet, réservé au worker ; port retiré | `test_compose_securite.py` |
| RIB sans mot de passe | Mot de passe redemandé, e-mail d'alerte | `test_archiveur_parametres.py` |
| « Rétablie » republiait tout | État d'avant gardé au journal ; jamais republiée si autre chose la bloque | `test_px12.py` |
| Liens signés par le compte principal | Compte MinIO en lecture seule (`infra/minio/comptes.sh`) | `test_px12.py`, essai : écrire, effacer et lister refusés |
| Paiement et retrait simultanés | Verrou commun sur la séquence ; payé après un blocage : licence suspendue | `test_px12.py` |

### Trouvé par ce second audit

| Gravité | Problème | Correction |
|---|---|---|
| Critique (configuration) | Un `.env` copié de l'exemple gardait des secrets publics : avec le mot de passe MinIO, on fabrique un lien vers tout original ou pièce d'identité | Démarrage refusé en ligne ; `scripts/securiser_env.py` |
| Haute | Préemption de compte : s'inscrire avec l'adresse d'une victime et garder l'accès quand elle vient avec Google | Au premier rattachement : mot de passe, sessions, liens et RIB annulés |
| Haute | Retour Google non lié au navigateur : un lien connectait la victime au compte de l'attaquant | Cookie lié au `state` et au jeton d'inscription |
| Haute | Avec Flouci réel, le paiement simulé restait ouvert : licence gratuite | Refusé hors mode test |
| Haute | Un paiement Flouci confirmé après une demande de retrait activait la licence (règle 10) | Licence suspendue |
| Haute | Lien « mot de passe oublié » écrit dans les journaux, jamais envoyé | Envoyé par e-mail ; jamais journalisé en ligne |
| Moyenne | Essais simultanés : plus de 5 essais sur un code de signature ou d'équipe | Compteur atomique, limite de débit |
| Moyenne | Envois de codes et demandes éducation peu ou pas limités | Limites par heure, taille du texte bornée |
| Moyenne | Dépendances vulnérables (Playwright, PostCSS) | Mises à jour : 0 alerte `npm audit` et `pip-audit` |
| Faible | Carte complète de l'API publiée (`/docs`, `/openapi.json`) | Coupée en ligne |
| Faible | Pas d'en-têtes de sécurité sans Caddy | Posés aussi par Next.js |
| Fiabilité | Fiche culturelle mise en file avant d'être enregistrée | Enregistrée d'abord |

Historique Git : aucune vraie valeur secrète, aucun `.env`, média ou clé privée. Seules les
valeurs d'exemple de `.env.example` y figurent.

### Risques acceptés, avec leur raison

- **Une demande de retrait anonyme bloque une séquence** : c'est la règle 10. Limite de
  5 par heure et par adresse, et l'équipe rétablit.
- **Sans Caddy (interface derrière un tunnel), tous les visiteurs partagent la même limite
  de débit** : exposer Caddy, pas le port 3000. Derrière un tunnel, lui déclarer ce
  mandataire de confiance (`trusted_proxies`).
- **`MODE_DEMO` sans e-mail configuré affiche les codes à l'écran** : mettre
  `MODE_DEMO=false` dès que le site est public.
- **L'adresse n'est pas vérifiée à l'inscription par mot de passe.** Un archiveur est
  vérifié par l'équipe avant de publier, et Google neutralise la préemption.
- **Actions GitHub tierces épinglées par étiquette**, pas par empreinte.
- **Plusieurs dépôts de 4 Go simultanés peuvent remplir le disque** : baisser
  `TAILLE_MAX_ENVOI_MO` sur une petite machine.
- **Test d'intrusion sur la VM** : à faire quand elle existe.

## Changer les secrets

À faire avant toute exposition publique, et sur tout poste parti de `.env.example`.

```bash
python3 scripts/securiser_env.py --appliquer   # garde une copie de l'ancien .env
docker compose up -d db                        # recharge l'environnement ; les données restent
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v p="$POSTGRES_PASSWORD"' < infra/db/mot-de-passe.sql
docker compose up -d                           # Redis, MinIO et son compte de lecture
```

Les codes en cours et les liens signés déjà remis cessent de marcher. Les sessions, la base
et les fichiers ne changent pas.
