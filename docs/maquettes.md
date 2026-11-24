# Maquettes Eterna : écrans, cas d'usage et priorités

Source pour créer les tickets. Le design complet est dans Figma :
https://www.figma.com/design/QcZFbT8C1KHw8cbXxOxgnn/Eterna-%E2%80%93-Design-du-site--1-

Les écrans sont sur la page **Site**, rangés en 5 sections : Compte et conditions, Parcours créateur, Parcours archiveur, Espace admin, Composants de la maquette.
**Chaque écran a son image : `docs/maquettes/<ID>.jpg`** (A1.jpg … D6.jpg). C'est elle que Claude Code regarde en premier.
Pour ouvrir un écran dans Figma, ajouter `?node-id=` au lien (le `:` de l'identifiant devient `-`).

## Priorités

| Priorité | Échéance | Écrans |
| --- | --- | --- |
| **P0** | Demi-finale, 21 nov. | A1, B1, B2, B3, B4, B6, C3, C4, C7, C10 + pipeline et CI/CD (voir `docs/tickets/`) |
| **P1** | Finale, 25 nov. | A2, A3, B5, B7, B8, B9, B11, C1, C2, C5, C6, C8, C9, C11, C12, D2, D4 |
| **Perspective** | Après le hackathon | A4, B10, C13, D1, D3, D5, D6, vrais paiements (carte, e-DINAR, Flouci, PayPal) |

P0 correspond au scénario de démo : se connecter, déposer, préparer par l'IA, relire les sous-titres, signer, publier, chercher, voir la fiche, obtenir une licence simulée. A1 est passé en P0 parce que la démo enchaîne une archiveuse puis une créatrice.

## Design (rappel)

- Couleurs : fond `#FFFFFF`, zones `#F1F3F1`, texte et boutons `#172033`, texte secondaire `#6B7078`, bordures `#E2E5E2`.
  Rouge `#D0382B` seulement pour le point du logo, les erreurs, « bloqué » et les actions qui suppriment. Jaune `#F5D547` seulement pour les sous-titres sur la vidéo. Vert `#2F7D4F` pour « validé ».
- Polices : **Archivo** (interface), **Archivo Narrow** (lieu, année, durée, timecodes), **Newsreader** (paroles des personnes filmées : transcriptions, citations).
- Peu d'images : une petite vignette par résultat et le lecteur vidéo. Pas de grandes photos, pas de carrousels.
- Les variables de couleur et les styles de texte sont sur la page Fondations du fichier Figma.

## Composants réutilisables (section « Composants de la maquette »)

| Composant | Id Figma | Rôle |
| --- | --- | --- |
| En-tête | 56:2747 | Logo (vers l'accueil), barre de recherche (cachée sur l'accueil, qui a déjà la grande), « Mes licences », avatar qui ouvre le menu du compte |
| En-tête archiveur | chercher par son nom | Logo (vers C1), « Espace archiveur », recherche dans ses archives (vers C2), « Voir le site », compte de l'archiveur (vers C13) |
| En-tête admin | chercher par son nom | Logo (vers D1), « Équipe Eterna », « Voir le site », « Se déconnecter », compte du membre de l'équipe |
| Pied de page | page Fondations | Sur toutes les pages : logo, « © 2026 Eterna », Conditions d'utilisation, Confidentialité, Nous écrire. Pas de navigation : elle est dans l'en-tête |
| Demande de retrait | chercher par son nom | Formulaire de retrait, puis « Demande envoyée » avec la séquence bloquée |
| Recherche accueil | 29:1258 | Grande barre de recherche ; la phrase d'exemple change toute seule |
| Résultat | 44:723 | Ligne de résultat : vignette, titre, lieu, phrase trouvée, prix, favori |
| Carte vidéo | 29:1209 | Carte vidéo ; au survol, aperçu muet avec sous-titre |
| Pastille | 29:1223 | Filtre actif ou non |
| Case à cocher | 39:1320 | Case cochée ou non |
| Onglets fiche | 34:1123 | Transcription, Droits, Vidéos similaires |
| Choix de licence | 44:1404 | Documentaire, Éducation (avec justificatif), Réseaux sociaux |
| Moyen de paiement | 44:1675 | Carte bancaire, e-DINAR, Flouci, PayPal |
| Statut de la demande | 53:2694 | Demande éducation : en attente, puis acceptée |
| Profil inscription | 39:1415 | Formulaire d'inscription créateur ou archiveur |
| Conditions | 39:1490 | Conditions créateurs, archiveurs, confidentialité |
| Navigation/Admin | 57:2898 | Menu de gauche de l'espace admin |
| Examen demande éducation | 57:3334 | À examiner, acceptée, refusée |
| Examen signalement | 57:3685 | À décider, retirée, rétablie |

Le menu de gauche de l'archiveur (« Navigation/Archiveur ») et les boutons, badges et champs sont sur la page Fondations.
Dans les espaces archiveur et admin, le menu de gauche ne contient que les rubriques ; le logo et le compte sont dans l'en-tête.

---

## Compte et conditions

### A1 · Connexion (P1) : node 39:1497
- **Cas d'usage** : se connecter.
- **À afficher** : « Continuer avec Google », « Continuer avec Microsoft », ou e-mail et mot de passe ; « Rester connecté » ; « Mot de passe oublié ? » ; lien vers l'inscription ; liens Conditions et Confidentialité ; lien « Accès équipe Eterna ».
- **Démo** : e-mail et mot de passe suffisent. Google est disponible (PX-01, `docs/connexion-google.md`) ; Microsoft est retiré.

### A2 · Inscription (P1) : node 39:1560
- **Cas d'usage** : créer un compte.
- **À afficher** : choix du profil « Je cherche des archives » (créateur) ou « Je dépose des archives » (archiveur) ; nom, e-mail, mot de passe ; cases des conditions qui changent selon le profil :
  - créateur : accepter les conditions des créateurs et la confidentialité ;
  - archiveur : accepter les conditions des archiveurs et la confidentialité, et garantir détenir les droits des archives.
- **Après** : créateur vers B1, archiveur vers C1.
- **Règle** : impossible de créer le compte sans cocher les conditions.

### A3 · Conditions d'utilisation (P1) : node 39:1636
- **Cas d'usage** : lire les conditions de son profil.
- **À afficher** : 3 onglets, Créateurs (7 articles, dont la licence éducation), Archiveurs (6 articles, dont la commission de 20 %), Confidentialité (4 articles).
- **Attention** : textes d'exemple, à faire relire par un juriste avant tout lancement réel.

### A4 · Code de sécurité (Perspective) : node 57:2982
- **Cas d'usage** : connexion de l'équipe Eterna avec un code reçu par SMS, puis accès à D1.

---

## Parcours créateur

### B1 · Accueil (P0) : node 44:726
- **Cas d'usage** : chercher une séquence.
- **À afficher** : titre « Retrouvez la scène exacte. » ; grande barre de recherche ; exemples cliquables ; listes « Par région », « Par langue », « Par thème » ; « Ajoutées cette semaine » (3 résultats) ; 3 étapes « Comment obtenir une séquence » ; encart pour les archiveurs.

### B2 · Résultats (P0) : node 44:915
- **Cas d'usage** : comparer les séquences trouvées.
- **À afficher** : la requête ; le nombre de résultats ; le tri ; les filtres à gauche (usage autorisé, région, langue, époque) ; une liste de résultats (vignette, titre, lieu, année, langue, durée, **phrase trouvée dans la transcription avec les mots qui correspondent en gras**, prix, favori, « Accord des personnes filmées »).
- **Règle éthique** : seules les séquences validées et signées par leur archiveur apparaissent. Une séquence bloquée n'apparaît jamais.

### B3 · Fiche séquence (P0) : node 34:1397
- **Cas d'usage** : regarder une séquence avant de l'acheter.
- **À afficher** :
  - un lecteur avec sous-titres en jaune, le filigrane « Aperçu Eterna, basse qualité » et le choix de la langue ;
  - 3 onglets : Transcription (texte original, ligne active, mention « Texte proposé par l'IA et vérifié par… »), Droits (ce qu'on peut faire, ce qu'on ne peut pas faire), Vidéos similaires ;
  - à droite : titre, lieu, année, langue, durée, archiveur, « Accord des personnes filmées », prix « à partir de », la part de l'archiveur, les boutons « Choisir une licence » et « Ajouter aux favoris » ;
  - sous l'accord : « Vous apparaissez dans cette vidéo ? Demander le retrait » (vers B11).

### B4 · Licence (P0) : node 44:1411
- **Cas d'usage** : choisir sa licence.
- **À afficher** : 3 usages (Documentaire 90 DT, 2 ans ; Éducation et recherche, gratuit ; Réseaux sociaux 40 DT, 1 an) ; ce que comprend la licence ; un récapitulatif (usage, durée, territoire, total, « dont 72 DT pour l'archiveur et 18 DT pour Eterna », la maquette affichant encore l'ancien partage 70 / 30) ; la case « J'accepte les conditions de la licence ».
- **Éducation** : formulaire justificatif (établissement, statut, cours ou projet, fichier PDF ou photo), puis bouton « Envoyer ma demande » vers B9.
- **Après** : paiement (B5) pour Documentaire et Réseaux sociaux.

### B5 · Paiement (P1) : node 44:1688
- **Cas d'usage** : payer.
- **À afficher** : 4 moyens (carte bancaire, e-DINAR, Flouci avec code QR, PayPal) ; formulaire selon le moyen ; récapitulatif de la commande ; « Payer 90 DT » ; mention du paiement chiffré.
- **Démo** : paiement simulé.

### B6 · Confirmation (P0) : node 44:1825
- **Cas d'usage** : licence obtenue.
- **À afficher** : « Licence obtenue », l'usage et la date de fin, le bouton « Télécharger la vidéo » (vers B7), l'attestation de licence PDF, la facture PDF, la copie envoyée par e-mail.

### B7 · Téléchargement (P1) : node 44:1917
- **Cas d'usage** : télécharger la vidéo en haute qualité.
- **À afficher** :
  - la qualité (originale, HD 1080p, web 720p, avec la taille) ;
  - les sous-titres (incrustés, fichier .srt, sans) et leur langue ;
  - la durée (séquence exacte, ou avec 5 s de marge) ;
  - la version restaurée par l'IA en option, livrée à côté de l'original et marquée « restaurée par IA », seulement si l'archiveur l'a autorisée ;
  - le résumé du fichier et « Télécharger ».

### B8 · Mon espace (P1) : node 49:1453
- **Cas d'usage** : retrouver ses achats.
- **À afficher** : mes licences (télécharger), mes demandes de licence éducation (en attente, acceptée, refusée avec la raison), mes factures, mes favoris, un lien vers les paramètres du compte.

### B9 · Demande envoyée (P1) : node 53:2696
- **Cas d'usage** : attendre la réponse à une demande éducation.
- **À afficher** : le suivi en 3 étapes (envoyée, vérification du justificatif, réponse par e-mail), le récapitulatif, le statut. Une fois acceptée : « Télécharger la vidéo ».
- **Règle** : réponse en général sous 48 h, après vérification du justificatif par l'équipe Eterna (D2).

### B10 · Paramètres du compte (Perspective) : node 56:2764
- **Cas d'usage** : gérer son compte.
- **À afficher** : profil, connexion et sécurité, paiement, notifications, confidentialité (télécharger mes données, supprimer mon compte), se déconnecter.
- **Menu du compte** : un clic sur l'avatar de l'en-tête ouvre Mon espace, Mes licences, Mes demandes, Paramètres du compte et Se déconnecter.

### B11 · Demander un retrait (P1) : node 66:3729
- **Cas d'usage** : une personne filmée (ou un proche, ou quelqu'un qui agit pour elle) demande qu'une vidéo soit retirée.
- **À afficher** : « Vous êtes » (la personne filmée, un proche, une personne qui agit pour elle) ; la vidéo concernée et le moment où l'on apparaît ; le message ; une pièce d'identité (seulement pour vérifier la demande, puis supprimée) ; la case « Je certifie que ces informations sont exactes » ; « Envoyer la demande ».
- **Après l'envoi** : « Demande envoyée », avec le suivi en 3 étapes (séquence bloquée, vérification par l'équipe, réponse par e-mail sous 72 h).
- **Règle éthique** : dès l'envoi, la séquence est bloquée : plus personne ne peut l'acheter. L'équipe décide ensuite dans D4.

---

## Parcours archiveur

### C1 · Tableau de bord (P1) : node 11:522
- **À afficher** : indicateurs (heures d'archives, séquences publiées, à vérifier, revenus du mois), archives en préparation, séquences prêtes à vérifier.

### C2 · Mes archives (P1) : node 49:1635
- **À afficher** : la liste des archives avec leur statut (à vérifier, en préparation, publiée, bloquée avec accord manquant), les licences vendues et les revenus.

### C3 · Déposer une archive (P0) : node 49:1825
- **Cas d'usage** : déposer une vidéo.
- **À afficher** :
  - le fichier, avec la mention « original gardé tel quel » ;
  - titre, année, lieu, langues, description ;
  - **« Ce que l'IA doit préparer »**, avec des cases : découper en séquences ; créer les sous-titres (et choisir les langues) ; proposer titre et description ; proposer un prix ; version restaurée (non cochée par défaut) ;
  - droits et accords (cases et formulaires d'accord) ;
  - la mention « Eterna garde 20 % » ;
  - la case des conditions de dépôt ;
  - le bouton « Déposer et lancer la préparation ».

### C4 · Préparation (P0) : node 49:2016
- **À afficher** : l'avancement de chaque tâche de l'IA (copie de l'original, découpage, sous-titres, titres et descriptions, prix) et le bouton « Commencer la vérification ».

### C5 à C9 · Vérification en 5 étapes, puis C10 · Signature
Un fil d'étapes en haut : Séquences, Titres et descriptions, Sous-titres, Droits et accords, Prix, Signature. En bas, les boutons « Étape précédente » et « Valider et continuer ».

- **C5 · Vérifier les séquences (P1) : node 49:2150** : la frise des séquences et un tableau (début et fin, durée, pourquoi l'IA a coupé ici). Actions : fusionner, recouper, supprimer.
- **C6 · Vérifier les titres (P1) : node 49:2343** : pour chaque séquence, le titre, la description, le lieu, l'année et les mots-clés proposés par l'IA, modifiables. Badge « Proposé par l'IA » ou « Validé », case « Validé ».
- **C7 · Corriger les sous-titres (P0) : node 51:2037** : le lecteur, le texte original et les sous-titres ligne par ligne, les mots incertains signalés en orange, la case « J'ai relu les sous-titres de cette séquence ». Étape affichée seulement si l'archiveur a demandé des sous-titres.
- **C8 · Confirmer les droits (P1) : node 51:2211** : le détenteur ; les personnes filmées et l'état de leur accord (une séquence sans accord reste bloquée) ; les usages autorisés ; ce qui est toujours interdit (voix clonée, doublage, entraînement d'IA).
- **C9 · Valider les prix (P1) : node 51:2429** : pour chaque séquence, le prix proposé par l'IA avec sa fourchette ou sa raison, « Votre prix », « Votre part » et une case. Le prix réseaux sociaux vaut 45 % du prix documentaire, l'éducation est gratuite.
- **C10 · Signer et publier (P0) : node 51:2664** : le récapitulatif ; le texte d'engagement que l'archiveur signe ; la case « Je certifie l'exactitude de ces informations » ; le nom complet ; le code reçu par SMS ; « Signer et publier ».
  - **Règle** : rien n'est publié avant la signature. La signature crée une attestation datée, ajoutée au journal (D6).

### C11 · Archive publiée (P1) : node 51:2837
Le nombre de séquences publiées ; l'attestation signée (qui, quand, PDF) ; les séquences restées bloquées ; « Voir sur le site ».

### C12 · Revenus (P1) : node 51:2945
Ce mois-ci, les licences vendues, le prochain virement ; un tableau (date, séquence, usage, prix, votre part de 80 %, part Eterna de 20 %).

### C13 · Paramètres (Perspective) : node 56:2928
Organisation, téléphone pour le code de signature, compte bancaire et fréquence des virements, sécurité et membres de l'équipe, « Retirer toutes mes archives », se déconnecter.

---

## Espace admin (équipe Eterna)

### D1 · Tableau de bord (Perspective) : node 57:3024
Les chiffres du mois (dont la part Eterna), ce qui attend une décision (signalements, demandes éducation, nouveaux archiveurs, virements) et les dernières activités.

### D2 · Demandes éducation (P1) : node 57:3339
La liste des demandes ; l'examen du justificatif (aperçu, vérifications à cocher, raison du refus) ; « Accepter » ou « Refuser ». Le demandeur est prévenu par e-mail et la licence apparaît dans B8.

### D3 · Nouveaux archiveurs (Perspective) : node 59:3414
Vérifier un compte archiveur (documents, statut) avant sa première publication.

### D4 · Signalements et retraits (P1) : node 57:3690
Une demande de retrait d'une personne filmée **bloque la séquence tout de suite** et prévient l'archiveur. L'équipe décide ensuite :
- « Retirer définitivement » : les licences en cours sont suspendues et remboursées ;
- « Rétablir la séquence » : un accord signé a été trouvé.

Les erreurs de sous-titres et les usages non autorisés signalés arrivent aussi ici.

### D5 · Finances (Perspective) : node 59:3578
Licences payantes, part des archiveurs (80 %), part Eterna (20 %), virements du 1er du mois, remboursements sous 14 jours.

### D6 · Journal (Perspective) : node 59:3749
Chaque signature, licence, décision et connexion de l'équipe, avec la date et l'heure. Le journal ne peut pas être modifié.

---

## Données de démo

Les noms, prix, chiffres et images des maquettes sont des exemples. Les images sont générées par IA et ne sont pas de vraies archives. Pour la démo réelle, utiliser les archives enregistrées avec l'accord des intervenants (voir CLAUDE.md).
