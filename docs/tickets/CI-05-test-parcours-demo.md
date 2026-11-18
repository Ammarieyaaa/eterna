---
id: CI-05
ordre: 34
titre: Test de bout en bout du parcours de démo (Playwright)
type: ci
domaine: CI/CD
labels: ci-cd, prototype
priorite: P1
branche: ci/CI-05-test-parcours-demo
depend_de: B6, C10
taille: M
maquette: 
figma: 
issue: 69
---

# [CI-05] Test de bout en bout du parcours de démo (Playwright)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | CI/CD | M (½ à 1 jour) | `ci/CI-05-test-parcours-demo` |

**Dépend de** : B6 (Licence obtenue), C10 (Signer et publier)  
**Débloque** : —

## Pourquoi

En finale, le prototype doit marcher du premier coup devant le jury. Un test automatique rejoue le parcours de démo à chaque PR : dépôt, signature, recherche, fiche, licence.

## Ce qu'il faut faire

1. `frontend/e2e/parcours-demo.spec.ts` avec Playwright : connexion archiveuse → dépôt d'une courte vidéo générée par ffmpeg pendant le test → attente de la préparation → relecture des sous-titres → signature (code du mode démo) → déconnexion → recherche → fiche → licence → confirmation.
2. Job `e2e` dans `ci.yml` : `docker compose up -d --build`, attente de `/health`, `npx playwright test`, captures et vidéo en artefact si échec. Seulement sur les PR vers main (le job est long).
3. Modèles d'IA simulés dans ce test (variable `MODELES_SIMULES=true` côté worker) pour qu'il tienne en quelques minutes.

## Fichiers

- `frontend/e2e/parcours-demo.spec.ts` : parcours
- `frontend/playwright.config.ts` : configuration
- `.github/workflows/ci.yml` : job e2e

## Règles éthiques concernées

- **Règle 9.** Rien n'est publié sans la signature de l'archiveur (case, nom, code) ; la signature crée une attestation datée, inscrite au journal.

## Critères d'acceptation

- [ ] Le parcours complet passe en CI
- [ ] En cas d'échec, captures et vidéo sont téléchargeables
- [ ] Aucun média réel utilisé

## Tests et vérifications

- Le test lui-même

```bash
cd frontend && npx playwright test
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CI-05`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CI-05 d'Eterna : « Test de bout en bout du parcours de démo (Playwright) » (issue #69).

1. Lis CLAUDE.md, puis docs/tickets/CI-05-test-parcours-demo.md en entier.
2. Vérifie que ces tickets sont fermés : B6, C10. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CI-05-test-parcours-demo
   python3 scripts/kanban.py statut CI-05 "En cours"
4. Fais exactement ceci :
   1) `frontend/e2e/parcours-demo.spec.ts` avec Playwright : connexion archiveuse → dépôt d'une courte vidéo générée par ffmpeg pendant le test → attente de la préparation → relecture des sous-titres → signature (code du mode démo) → déconnexion → recherche → fiche → licence → confirmation.
   2) Job `e2e` dans `ci.yml` : `docker compose up -d --build`, attente de `/health`, `npx playwright test`, captures et vidéo en artefact si échec. Seulement sur les PR vers main (le job est long).
   3) Modèles d'IA simulés dans ce test (variable `MODELES_SIMULES=true` côté worker) pour qu'il tienne en quelques minutes.
5. Contraintes : règles éthiques 9 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   cd frontend && npx playwright test
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CI-05): <résumé> (#69) »
   - git push -u origin ci/CI-05-test-parcours-demo
   - gh pr create --base main --title "ci(CI-05): Test de bout en bout du parcours de démo (Playwright)" avec le modèle de PR rempli et « Fixes #69 »
   - python3 scripts/kanban.py statut CI-05 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CI-05-test-parcours-demo`
2. `gh pr create --base main --title "ci(CI-05): Test de bout en bout du parcours de démo (Playwright)"`, avec « Fixes #69 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
