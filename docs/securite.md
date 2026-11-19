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

### Reste à faire (connu, assumé pour la démo)

- Redis sans mot de passe (joignable seulement en local et sur le réseau Docker).
- Le modèle local (`llm`) est joignable par l'API et l'interface, pas seulement par le worker.
- Changer le RIB ne redemande pas le mot de passe.
- Une décision « rétablie » remet la séquence en `publiee` même si elle était bloquée pour une autre
  raison (la vue la garde cachée, mais l'état affiché est faux).
- Les liens signés utilisent les identifiants principaux de MinIO : un compte de service en lecture
  seule serait préférable.
- Paiement et demande de retrait simultanés : une licence peut rester active quelques instants.
