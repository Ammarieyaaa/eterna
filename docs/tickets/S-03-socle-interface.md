---
id: S-03
ordre: 6
titre: Socle de l'interface : design system, en-têtes, pied de page, mises en page
type: feat
domaine: Socle
labels: prototype, front
priorite: P0
branche: feat/S-03-socle-interface
depend_de: CI-01
taille: L
maquette: 
figma: 
issue: 41
---

# [S-03] Socle de l'interface : design system, en-têtes, pied de page, mises en page

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Socle | L (1 à 2 jours) | `feat/S-03-socle-interface` |

**Dépend de** : CI-01 (Rendre la CI stricte : versions figées, lint, format et types)  
**Débloque** : A1, C3, B1, B2, A2, A3, B8, C1, C2, C12, D2, D4, B10, C13

## Pourquoi

Les 34 écrans partagent la même palette, les mêmes polices, les mêmes en-têtes et le même pied de page. Les construire une fois, fidèles aux maquettes, évite 34 variantes. L'ancienne palette « argile » de `tokens.css` est abandonnée.

## Ce qu'il faut faire

1. Tailwind CSS v4 (`@tailwindcss/postcss`). Remplacer `frontend/src/styles/tokens.css` par les jetons « table lumineuse », exposés dans `@theme` :
   - fond `#FFFFFF`, surface `#F1F3F1`, surélevé `#E6E9E6`, bordures `#E2E5E2` et `#C9CEC9` ;
   - encre `#172033` (texte et boutons principaux), texte secondaire `#6B7078`, atténué `#8E939A` ;
   - rouge `#D0382B` **seulement** pour le point du logo, les erreurs, « bloqué » et les suppressions ;
   - jaune `#F5D547` **seulement** pour les sous-titres sur la vidéo ;
   - succès `#2F7D4F`, alerte `#A8650A`.
2. Polices avec `next/font/google` : Archivo (400, 500, 600) pour l'interface, Archivo Narrow (400, 500) pour lieu, année, durée et timecodes, Newsreader (400) pour les paroles des personnes filmées. Styles : Display 64/68, H1 40/46, H2 28/34, H3 20/26, Corps large 18/28, Corps 16/24, Petit 14/20, Légende 14/18 (Narrow), Timecode 13/16 (Narrow), Méta 15/20 (Narrow), Parole 21/32 (Newsreader), Parole petite 17/26.
3. Composants dans `frontend/src/components/` : `Bouton` (primaire, secondaire), `Badge` (Validé, Non relu, Bloqué, En traitement, Neutre), `Champ`, `ChampRecherche`, `CaseACocher`, `Logo`, `Onglets`, `Tableau`.
4. En-têtes (comparer avec les maquettes) :
   - `EnTeteSite` : logo → accueil, barre de recherche (cachée sur l'accueil), « Mes licences », compte avec menu (Mon espace, Mes licences, Mes demandes, Paramètres du compte, Se déconnecter) ; non connecté : « Se connecter » ;
   - `EnTeteArchiveur` : logo → tableau de bord, « Espace archiveur », « Rechercher dans mes archives », « Voir le site », compte → paramètres ;
   - `EnTeteAdmin` : logo, « Équipe Eterna », « Voir le site », « Se déconnecter », compte.
5. `PiedDePage` identique partout : logo, « © 2026 Eterna », Conditions d'utilisation, Confidentialité, Nous écrire. Aucune navigation dans le pied de page.
6. Menus de gauche : `NavigationArchiveur` (Tableau de bord, Mes archives, À vérifier avec compteur, Revenus, Paramètres) et `NavigationAdmin` (Tableau de bord, Éducation, Archiveurs, Signalements, Finances, Journal, avec compteurs).
7. Mises en page App Router : `app/(site)/layout.tsx`, `app/(compte)/layout.tsx` (barre simple : logo et un bouton), `app/archiveur/layout.tsx` (en-tête fixe, menu, contenu, pied), `app/admin/layout.tsx`.
8. `frontend/src/lib/api.ts` (fetch avec `credentials: "include"`, base `/api`, erreurs typées) et `frontend/src/lib/session.ts` (lecture de `/api/comptes/moi` côté serveur, redirection vers `/connexion?suite=…` si le rôle ne correspond pas).
9. Tests : Vitest et Testing Library (script `npm run test`).
10. Page `/styleguide` (seulement en développement) qui montre tous les composants, pour la relecture.

## Fichiers

- `frontend/src/styles/tokens.css` : nouvelle palette
- `frontend/src/app/layout.tsx` : polices, lang=fr
- `frontend/src/components/*` : composants
- `frontend/src/app/(site)/layout.tsx` : site créateur
- `frontend/src/app/(compte)/layout.tsx` : connexion, inscription, conditions
- `frontend/src/app/archiveur/layout.tsx` : espace archiveur
- `frontend/src/app/admin/layout.tsx` : espace admin
- `frontend/src/lib/api.ts` : client API
- `frontend/src/lib/session.ts` : session et rôles
- `frontend/src/app/styleguide/page.tsx` : relecture des composants

## Critères d'acceptation

- [ ] Couleurs, polices et tailles identiques aux maquettes (`docs/maquettes/B1.jpg`, `C1.jpg`, `D1.jpg`)
- [ ] Le rouge n'apparaît que sur le point du logo, les erreurs et « bloqué » ; le jaune seulement sur les sous-titres
- [ ] La barre de recherche de l'en-tête est cachée sur l'accueil
- [ ] Le pied de page ne contient aucun lien de navigation
- [ ] Les mises en page archiveur et admin redirigent un utilisateur qui n'a pas le bon rôle
- [ ] Contrastes AA, focus visible au clavier, `lang="fr"`
- [ ] Capture de `/styleguide` dans la PR

## Tests et vérifications

- Test du menu du compte (ouverture, 5 entrées)
- Test de `EnTeteSite` : recherche masquée quand `afficherRecherche=false`

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket S-03`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket S-03 d'Eterna : « Socle de l'interface : design system, en-têtes, pied de page, mises en page » (issue #41).

1. Lis CLAUDE.md, puis docs/tickets/S-03-socle-interface.md en entier.
2. Vérifie que ces tickets sont fermés : CI-01. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/S-03-socle-interface
   python3 scripts/kanban.py statut S-03 "En cours"
4. Fais exactement ceci :
   1) Tailwind CSS v4 (`@tailwindcss/postcss`). Remplacer `frontend/src/styles/tokens.css` par les jetons « table lumineuse », exposés dans `@theme` :
      - fond `#FFFFFF`, surface `#F1F3F1`, surélevé `#E6E9E6`, bordures `#E2E5E2` et `#C9CEC9` ;
      - encre `#172033` (texte et boutons principaux), texte secondaire `#6B7078`, atténué `#8E939A` ;
      - rouge `#D0382B` **seulement** pour le point du logo, les erreurs, « bloqué » et les suppressions ;
      - jaune `#F5D547` **seulement** pour les sous-titres sur la vidéo ;
      - succès `#2F7D4F`, alerte `#A8650A`.
   2) Polices avec `next/font/google` : Archivo (400, 500, 600) pour l'interface, Archivo Narrow (400, 500) pour lieu, année, durée et timecodes, Newsreader (400) pour les paroles des personnes filmées. Styles : Display 64/68, H1 40/46, H2 28/34, H3 20/26, Corps large 18/28, Corps 16/24, Petit 14/20, Légende 14/18 (Narrow), Timecode 13/16 (Narrow), Méta 15/20 (Narrow), Parole 21/32 (Newsreader), Parole petite 17/26.
   3) Composants dans `frontend/src/components/` : `Bouton` (primaire, secondaire), `Badge` (Validé, Non relu, Bloqué, En traitement, Neutre), `Champ`, `ChampRecherche`, `CaseACocher`, `Logo`, `Onglets`, `Tableau`.
   4) En-têtes (comparer avec les maquettes) :
      - `EnTeteSite` : logo → accueil, barre de recherche (cachée sur l'accueil), « Mes licences », compte avec menu (Mon espace, Mes licences, Mes demandes, Paramètres du compte, Se déconnecter) ; non connecté : « Se connecter » ;
      - `EnTeteArchiveur` : logo → tableau de bord, « Espace archiveur », « Rechercher dans mes archives », « Voir le site », compte → paramètres ;
      - `EnTeteAdmin` : logo, « Équipe Eterna », « Voir le site », « Se déconnecter », compte.
   5) `PiedDePage` identique partout : logo, « © 2026 Eterna », Conditions d'utilisation, Confidentialité, Nous écrire. Aucune navigation dans le pied de page.
   6) Menus de gauche : `NavigationArchiveur` (Tableau de bord, Mes archives, À vérifier avec compteur, Revenus, Paramètres) et `NavigationAdmin` (Tableau de bord, Éducation, Archiveurs, Signalements, Finances, Journal, avec compteurs).
   7) Mises en page App Router : `app/(site)/layout.tsx`, `app/(compte)/layout.tsx` (barre simple : logo et un bouton), `app/archiveur/layout.tsx` (en-tête fixe, menu, contenu, pied), `app/admin/layout.tsx`.
   8) `frontend/src/lib/api.ts` (fetch avec `credentials: "include"`, base `/api`, erreurs typées) et `frontend/src/lib/session.ts` (lecture de `/api/comptes/moi` côté serveur, redirection vers `/connexion?suite=…` si le rôle ne correspond pas).
   9) Tests : Vitest et Testing Library (script `npm run test`).
   10) Page `/styleguide` (seulement en développement) qui montre tous les composants, pour la relecture.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(S-03): <résumé> (#41) »
   - git push -u origin feat/S-03-socle-interface
   - gh pr create --base main --title "feat(S-03): Socle de l'interface : design system, en-têtes, pied de page, mises en page" avec le modèle de PR rempli et « Fixes #41 »
   - python3 scripts/kanban.py statut S-03 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/S-03-socle-interface`
2. `gh pr create --base main --title "feat(S-03): Socle de l'interface : design system, en-têtes, pied de page, mises en page"`, avec « Fixes #41 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
