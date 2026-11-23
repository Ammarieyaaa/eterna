# Connexion avec Google (PX-01)

« Continuer avec Google » sur les pages Connexion et Inscription. Sans identifiants
Google dans `.env`, le bouton reste visible et renvoie vers la connexion avec
« La connexion avec Google n'est pas disponible pour le moment ».

## Le parcours

1. Le bouton mène à `GET /api/comptes/google?suite=<page>`. L'API tire un `state` et un
   `nonce` à usage unique (gardés 10 minutes dans Redis) et redirige vers Google.
2. Google renvoie vers `GET /api/comptes/google/retour?code=…&state=…`. L'API efface le
   `state` (pas de rejeu), échange le `code` contre le jeton d'identité, directement auprès
   de Google, puis vérifie l'émetteur, le destinataire (notre identifiant client),
   l'expiration, le `nonce` et que l'adresse est **vérifiée par Google**.
3. Selon l'adresse :
   - **compte existant** (créateur ou archiveur) : session ouverte, `connexion.google`
     inscrit au journal, retour à la page de départ ;
   - **compte de l'équipe** : refusé. L'équipe garde e-mail, mot de passe et code de
     sécurité (A6) ;
   - **adresse inconnue** : page « Compléter votre inscription » (lien valable
     15 minutes). La personne choisit son profil et accepte les conditions, comme à
     l'inscription classique (un archiveur garantit aussi ses droits, règle 1). Le compte
     est créé, `compte.inscription` inscrit au journal avec `via: google`.

Seuls l'adresse e-mail et le nom sont demandés à Google (`openid email profile`).
Aucune archive ne passe par Google (règle 5). Un compte créé par Google reçoit un mot de
passe aléatoire inconnu de tous : il se connecte avec Google, ou choisit un mot de passe
avec « Mot de passe oublié ».

## Créer les identifiants (une fois)

À faire par un membre de l'équipe, connecté au compte Google d'Eterna, sur
<https://console.cloud.google.com/> :

1. **Projet** : créer un projet « Eterna ».
2. **Écran de consentement** (Google Auth Platform → Branding) : nom « Eterna »,
   adresse d'assistance de l'équipe. Audience **Externe**, statut **Test**.
   Ajouter en **utilisateurs test** les adresses qui serviront à la démo (en mode test,
   seules elles peuvent se connecter, au plus 100).
3. **Accès aux données** : les champs d'application `openid`, `.../auth/userinfo.email`
   et `.../auth/userinfo.profile` suffisent (aucune validation Google nécessaire).
4. **Clients** → Créer un client → **Application Web** :
   - origines JavaScript autorisées : `http://localhost:3000` ;
   - URI de redirection autorisés : `http://localhost:3000/api/comptes/google/retour`
     (sur la VM : `https://<domaine>/api/comptes/google/retour`, et `URL_INTERFACE`
     doit valoir `https://<domaine>`).
5. Copier l'**ID client** et le **code secret** dans `.env` (jamais dans le dépôt) :

   ```env
   GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-…
   ```

6. Relancer l'API : `docker compose up -d api`.

## Vérifier

- Un utilisateur test sans compte Eterna : « Continuer avec Google » → choix du compte →
  « Compléter votre inscription » avec l'adresse en lecture seule → compte créé.
- Le même utilisateur ensuite : connexion directe, retour à la page de départ.
- L'adresse d'un compte de l'équipe : message « Les comptes de l'équipe Eterna se
  connectent avec leur e-mail… ».
- `redirect_uri_mismatch` chez Google : l'URI déclarée ne correspond pas exactement à
  `<URL_INTERFACE>/api/comptes/google/retour`.
