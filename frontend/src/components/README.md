# Composants d'interface

Socle commun aux trois espaces (S-03). Page de relecture : `/styleguide` (en développement seulement).

| Composant | Rôle |
|---|---|
| `Bouton`, `LienBouton` | Actions, variantes `primaire` et `secondaire`, tailles `petit` et `moyen` |
| `Badge` | État : Validé, Non relu, Bloqué, En traitement, Neutre |
| `Champ`, `CaseACocher` | Formulaires (libellé, aide, erreur) |
| `ChampRecherche` | Recherche en langage naturel (formulaire GET) |
| `Onglets`, `Tableau` | Contenus organisés |
| `EtatEcran` | Chargement, vide, erreur avec « Réessayer » |
| `Logo`, `Avatar` | Identité |
| `EnTeteSite`, `MenuCompte` | En-tête du site créateur |
| `EnTeteArchiveur`, `NavigationArchiveur` | Espace archiveur |
| `EnTeteAdmin`, `NavigationAdmin` | Espace admin |
| `PiedDePage` | Pied de page commun, sans navigation |

Couleurs et typographie : uniquement les jetons de `src/styles/tokens.css` (la palette Tailwind par défaut est désactivée).
Rouge (`erreur`) : point du logo, erreurs, « Bloqué », suppressions. Jaune (`sous-titre`) : sous-titres sur la vidéo.
