---
id: A6
titre: Codes de sécurité par e-mail en état de marche
type: tache
domaine: API
labels: back, prototype
priorite: P1
milestone: Finale – 25 nov
branche: chore/A6-codes-par-courriel
depend_de: A5 (PR #190, fusionnée)
taille: S (2 à 4 h)
issue: 206
---

# [A6] Codes de sécurité par e-mail en état de marche

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | API | S (2 à 4 h) | `chore/A6-codes-par-courriel` |

**Dépend de** : A5 (PR #190, fusionnée)

## Pourquoi

Le code de signature (règle 9) et le code de l'équipe (A4) sont **déjà envoyés par e-mail dans le code** (PR #190). Mais tant que `SMTP_*` est vide, la plateforme reste en mode démo et **affiche le code à l'écran**. Pour la finale, le code doit arriver par e-mail, comme dans le produit réel.

## Ce qu'il faut faire

1. **Compte d'envoi (équipe)** : créer le compte Gmail de l'équipe (Google demande un téléphone et une vérification : personne ne peut le faire à votre place). L'adresse `eterna@gmail.com` est sans doute prise.
2. **Validation en deux étapes**, puis **mot de passe d'application** (« Eterna SMTP ») : voir `docs/courriel.md`.
3. **`.env`** sur chaque machine de démo : `SMTP_HOTE=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_UTILISATEUR`, `SMTP_MOT_DE_PASSE` (sans espaces), `SMTP_EXPEDITEUR`. Jamais dans le dépôt.
4. **Comptes de démonstration** : leur donner des adresses e-mail réelles de l'équipe (sinon les codes partent vers `exemple.org`), par exemple avec des alias `+archiveur`, `+equipe`.
5. **Tester de bout en bout** : signature en C10 (code reçu, « Code envoyé par e-mail à… ») et code de l'équipe (A4) ; échec d'envoi (mauvais mot de passe) : message clair, aucun code gardé.
6. **Pour la finale** : `MODE_DEMO` ne doit plus afficher de code dès que `SMTP_*` est rempli (déjà le cas dans le code : à vérifier).

## Critères d'acceptation

- [ ] Code de signature et code de l'équipe reçus par e-mail
- [ ] Aucun code affiché à l'écran
- [ ] Aucun mot de passe ni identifiant SMTP dans le dépôt

## Règles

9 (signature), sécurité (secrets hors du dépôt).
