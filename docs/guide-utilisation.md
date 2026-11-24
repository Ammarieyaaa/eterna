# Guide d'utilisation

Ce que fait chaque rôle, écran par écran, avec l'adresse de la page. Les comptes de
démonstration sont créés par `python -m app.seed` (voir le [README](../README.md#5-créer-les-comptes-de-démonstration)).
L'interface existe en français, en arabe (de droite à gauche) et en anglais : le choix se
fait dans l'en-tête et reste mémorisé.

## Archiveur

Famille, fonds, radio ou télévision qui détient des vidéos.

| Étape | Page | Ce qui se passe |
|---|---|---|
| 1. Déposer | `/archiveur/deposer` | Fichier vidéo, informations de l'archive, langues parlées, langues des sous-titres. L'archiveur choisit ce que fait l'IA (règle 8) : restauration, découpage, sous-titres, titres, prix. Il dit aussi s'il autorise la licence éducation gratuite. L'original est gardé tel quel, avec son empreinte SHA-256. |
| 2. Suivre la préparation | `/archiveur/archives/<id>/preparation` | Les étapes défilent : copie vérifiée, son, restauration, transcription, découpage, sous-titres, titres, prix, indexation. Tout tourne en local (règle 5). |
| 3. Vérifier les séquences | `…/verifier/sequences` | Bornes des séquences et transcription, marquée « non relue » tant qu'elle n'est pas validée (règle 6). |
| 4. Vérifier les sous-titres | `…/verifier/sous-titres` | Sous-titres traduits, marqués « produit par IA », à corriger. |
| 5. Vérifier les titres | `…/verifier/titres` | Titres et descriptions proposés par le modèle local, à accepter ou réécrire. |
| 6. Vérifier les droits | `…/verifier/droits` | Droits détenus, personnes filmées et leur accord. Droits inconnus = séquence bloquée (règle 1). |
| 7. Fixer les prix | `…/verifier/prix` | Prix proposé par une formule transparente (15 à 47 DT en documentaire), modifiable. Le partage 80 / 20 est affiché. |
| 8. Signer | `…/verifier/signer` | Case, nom et code de sécurité (règle 9). La signature crée une attestation datée, inscrite au journal. Les séquences deviennent cherchables. |
| Ensuite | `/archiveur/archives`, `/archiveur/a-verifier` | Les archives déposées, et celles qui attendent une vérification. |
| Revenus | `/archiveur/revenus` | Licences vendues, part de 80 %, virements (simulés en démo). |
| Paramètres | `/archiveur/parametres` | Compte, RIB ou IBAN (seuls les 4 derniers chiffres sont affichés), fréquence des virements. |

**Fiche culturelle.** Quand un créateur la demande, l'archiveur la retrouve sur la fiche de
la séquence (`/sequences/<id>`, onglet « Contexte »). Il relit chaque repère, peut en
écarter ou retirer toutes les fiches de la séquence, puis valide. Le créateur ne la voit qu'après cette validation, inscrite au journal.

## Créateur

Réalisateur, documentariste, enseignant, journaliste.

| Étape | Page | Ce qui se passe |
|---|---|---|
| 1. Chercher | `/recherche` | Une phrase en langage naturel (« une femme qui parle de la révolution à Sidi Bouzid »). Seules les séquences signées et sans demande de retrait apparaissent. Chaque résultat dit pourquoi il sort : phrase surlignée et score. |
| 2. Consulter | `/sequences/<id>` | Aperçu filigrané, sous-titres, transcription, droits, prix. Onglet « Contexte » : demander la fiche culturelle. |
| 3. Choisir la licence | `/sequences/<id>/licence` | Documentaire (2 ans), réseaux sociaux (1 an) ou éducation (gratuite, 1 an, sur justificatif, si l'archiveur l'a autorisée). Le partage 80 / 20 est affiché avant le paiement. |
| 4. Payer | `/paiement/<licence>` | Flouci (environnement de test, page hébergée par Flouci) ; carte, e-DINAR et PayPal simulés, et c'est écrit à l'écran. |
| 5. Télécharger | `/licences/<id>/confirmation`, `/licences/<id>/telechargement` | Facture, licence et séquence, par un lien signé à durée courte. |
| Mon espace | `/mon-espace` | Licences, favoris, demandes éducation (`/demandes/<id>`). |
| Fiche culturelle | `/sequences/<id>`, onglet « Contexte » | Une fois validée par l'archiveur : repères sourcés (phrase de Wikipédia recopiée, moment de la citation), téléchargeable en PDF. |

**Demander un retrait.** Depuis une fiche séquence, `/sequences/<id>/retrait` : la
séquence est bloquée tout de suite (règle 10), puis l'équipe décide.

## Équipe Eterna (admin)

Connexion par mot de passe, puis code (`/equipe/code`).

| Page | Rôle |
|---|---|
| `/admin` | Tableau de bord : ce qui attend une décision |
| `/admin/education` | Demandes de licence éducation : justificatif, accord ou refus |
| `/admin/archiveurs` | Nouveaux archiveurs à vérifier |
| `/admin/signalements` | Signalements et demandes de retrait : décision inscrite au journal |
| `/admin/finances` | Licences, parts archiveur et Eterna, virements à faire |
| `/admin/journal` | Journal en ajout seul, avec la vérification de sa chaîne d'empreintes (règle 12) |

## Pages publiques

| Page | Rôle |
|---|---|
| `/` | Accueil |
| `/verifier` | Vérifier qu'une fiche culturelle en PDF vient bien d'Eterna et n'a pas été modifiée, avec le fichier ou le code écrit en bas de chaque page ; sans compte |
| `/credits` | Modèles, bibliothèques, photos, et leurs licences |
| `/contact`, `/conditions`, `/confidentialite` | Contact, conditions d'utilisation, confidentialité |
| `/connexion`, `/inscription`, `/mot-de-passe-oublie` | Comptes : e-mail et mot de passe, ou Google |
