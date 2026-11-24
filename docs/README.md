# Documentation d'Eterna

Point d'entrée de la documentation. La présentation générale (problème, solution, démarche
éthique, démarrage) est dans le [README du dépôt](../README.md).

## Comprendre le projet

| Document | Contenu |
|---|---|
| [guide-utilisation.md](guide-utilisation.md) | Les écrans, rôle par rôle : archiveur, créateur, équipe Eterna |
| [architecture.md](architecture.md) | Services, étapes de préparation, modèle de données, visibilité, journal |
| [ethique.md](ethique.md) | Comment chaque règle éthique se traduit dans le code ; fiche culturelle |
| [securite.md](securite.md) | Mesures en place, deux audits (19 et 22 novembre), risques acceptés |
| [choix-des-modeles.md](choix-des-modeles.md) | Modèles retenus, modèles écartés, licences, performances publiées |
| [mesures.md](mesures.md) | Les cinq mesures M-01 à M-05 : méthode, machine, résultats |
| [mesures/sous-titres-et-titres.md](mesures/sous-titres-et-titres.md) | Détail des mesures M-04 (sous-titres) et M-05 (titres) |
| [sources.md](sources.md) | Les sources des chiffres cités, avec ce que dit chacune |

## Mettre en route

| Document | Contenu |
|---|---|
| [README, Démarrage](../README.md#démarrage) | Lancer la pile en local avec Docker Compose |
| [derja-linto.md](derja-linto.md) | Activer la transcription de la derja par LinTO |
| [courriel.md](courriel.md) | Envoyer les codes de sécurité par e-mail |
| [connexion-google.md](connexion-google.md) | Connexion avec Google |
| [paiement-flouci.md](paiement-flouci.md) | Paiement Flouci en environnement de test |
| [deploiement.md](deploiement.md) | Mode d'emploi d'une VM en ligne (prêt, pas encore utilisé) |

## Interface

| Document | Contenu |
|---|---|
| [maquettes.md](maquettes.md) | Les écrans de la maquette Figma, bloc par bloc |
| `maquettes/*.jpg` | Une image par écran, qui fait foi |
| `captures/` | Captures du prototype à côté des maquettes |
| [credits-photos-accueil.md](credits-photos-accueil.md) | Auteurs et licences des photos de l'accueil |

## Équipe et suivi

| Document | Contenu |
|---|---|
| [../CONTRIBUTING.md](../CONTRIBUTING.md) | Branches, pull requests, relecture, fusion |
| [../CLAUDE.md](../CLAUDE.md) | Contexte, règles éthiques et conventions du dépôt |
| `tickets/` | Un fichier par ticket, aussi publiés en issues GitHub |
| `reports/` | Documents de présentation (idée, guide du pitch, témoignages, palette) |

## Sur l'API

La documentation des routes est générée par FastAPI : lancez la pile, puis ouvrez
<http://localhost:8000/docs>. Les routes sont regroupées par préfixe : `/comptes`,
`/archives`, `/archiveur`, `/sequences`, `/recherche`, `/licences`, `/paiements`,
`/factures`, `/favoris`, `/verification` et `/admin`.
