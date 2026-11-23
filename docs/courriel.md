# Envoi des codes de sécurité par e-mail

Le code de signature (C10) et le code de l'équipe (A4) partent par e-mail dès que
`SMTP_*` est rempli dans `.env`. Sans e-mail configuré, et seulement avec
`MODE_DEMO=true`, ils s'affichent à l'écran comme « code simulé ».

Seul un code à 6 chiffres part par e-mail : jamais une archive ni un extrait (règle 5).

## Avec un compte Gmail de l'équipe

C'est à une personne de l'équipe de créer le compte : Google demande un numéro de
téléphone et une vérification que personne ne peut faire à sa place.

1. **Créer le compte** sur <https://accounts.google.com/signup> (par exemple
   `eterna.plateforme@gmail.com` : l'adresse `eterna@gmail.com` est sans doute déjà prise).
2. **Activer la validation en deux étapes** : Compte Google → Sécurité → « Validation
   en deux étapes ». C'est obligatoire pour l'étape suivante.
3. **Créer un mot de passe d'application** : <https://myaccount.google.com/apppasswords>,
   nom « Eterna SMTP ». Google affiche 16 lettres une seule fois : les copier.
4. **Remplir `.env`** (sur chaque machine, jamais dans le dépôt) :

   ```env
   SMTP_HOTE=smtp.gmail.com
   SMTP_PORT=587
   SMTP_UTILISATEUR=eterna.plateforme@gmail.com
   SMTP_MOT_DE_PASSE=abcdefghijklmnop
   SMTP_EXPEDITEUR=eterna.plateforme@gmail.com
   ```

   Le mot de passe d'application s'écrit sans espaces.

5. **Relancer l'API** : `docker compose up -d api`.

## Vérifier

- C10 « Recevoir le code » : l'écran indique « Code envoyé par e-mail à a•••@exemple.org »
  et aucun code n'apparaît à l'écran.
- Si l'envoi échoue (mauvais mot de passe, réseau), l'écran affiche « L'e-mail n'a pas pu
  partir » et le code n'est pas gardé.

## Recevoir les codes des comptes de démonstration

Les comptes de démonstration (`python -m app.seed`) ont des adresses fictives
`@demo.eterna` : un code envoyé à `amina@demo.eterna` n'arrive nulle part. Pour la démo,
on les fait pointer vers la boîte de l'équipe avec un alias « + », que Gmail livre dans
la même boîte :

```env
DEMO_EMAIL_BASE=eterna.plateforme@gmail.com
```

Puis relancer le seed : `docker compose exec api python -m app.seed`. Les adresses
deviennent `eterna.plateforme+amina@gmail.com`, `eterna.plateforme+ines@gmail.com`, etc.,
et la connexion se fait avec ces nouvelles adresses. Le seed retrouve aussi les comptes
sous leur ancienne adresse : rien n'est créé en double. Vider la variable et relancer le
seed rend les adresses fictives.

Pour donner à chaque compte sa propre boîte (par exemple celles des membres de
l'équipe), `DEMO_EMAILS` passe avant `DEMO_EMAIL_BASE` :

```env
DEMO_EMAILS=createur=<adresse>,archiveur=<adresse>,admin=<adresse>
```

Ces adresses restent dans `.env` : jamais d'adresse personnelle dans le dépôt.

## Limites de Gmail

Environ 500 e-mails par jour depuis un compte gratuit : largement assez pour la démo.
Pour la production, un service d'envoi dédié (avec un domaine à soi) ira mieux ;
seules les variables `SMTP_*` changent.
