---
id: CD-02
ordre: 12
titre: Déploiement continu : chaque fusion sur main part sur la VM
type: ci
domaine: CI/CD
labels: ci-cd
priorite: P0
branche: ci/CD-02-deploiement-continu
depend_de: CD-01, CI-03
taille: S
maquette: 
figma: 
issue: 47
---

# [CD-02] Déploiement continu : chaque fusion sur main part sur la VM

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | S (2 à 4 h) | `ci/CD-02-deploiement-continu` |

**Dépend de** : CD-01 (Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement)), CI-03 (Dockerfile de l'interface et service web dans docker compose)  
**Débloque** : CD-03

## Pourquoi

Le workflow `cd.yml` est écrit : quand la CI de main est verte, il se connecte à la VM, récupère le commit, relance la pile et vérifie que l'API répond. Il lui manque les secrets et la première exécution.

## Ce qu'il faut faire

1. Variables du dépôt (non secrètes) : `gh variable set DEMO_HOTE --body <IP ou domaine>`, `gh variable set DEMO_UTILISATEUR --body deploiement`, `gh variable set DEMO_DOMAINE --body <domaine>`.
2. Environnement « demo » et ses secrets : `gh api -X PUT repos/{owner}/{repo}/environments/demo`, puis `gh secret set DEMO_CLE_SSH --env demo < eterna_actions` (clé privée de CD-01) et `gh secret set DEMO_EMPREINTE_SSH --env demo --body "$(ssh-keyscan -t ed25519 <hôte> 2>/dev/null | ssh-keygen -lf - | awk '{print $2}')"`. Supprimer ensuite la clé privée de ton poste.
3. Ajouter `DOMAINE=` et `COOKIE_SECURE=` (sans valeur réelle) dans `.env.example`, avec un commentaire.
4. Relire `.github/workflows/cd.yml` : déclenchement après la CI de main, test de fumée sur `/api/health`, retour arrière avec `gh workflow run CD -f ref=<commit>`.
5. Premier déploiement : fusionner cette PR → onglet Actions → CD vert → `https://<domaine>` affiche l'interface.
6. Tester le retour arrière une fois : `gh workflow run CD -f ref=<commit précédent>`.
7. Ajouter les badges CI et CD en haut du README.

## Fichiers

- `.github/workflows/cd.yml` : déjà écrit, à vérifier
- `.env.example` : DOMAINE et COOKIE_SECURE
- `README.md` : badges
- `docs/deploiement.md` : procédure de retour arrière

## Critères d'acceptation

- [ ] Une fusion sur main déclenche CD après une CI verte
- [ ] Le test de fumée échoue (rouge) si l'API ne répond pas
- [ ] Le retour arrière à un commit précis fonctionne
- [ ] Aucun secret n'apparaît dans les journaux d'Actions
- [ ] Les badges CI et CD sont dans le README

## Tests et vérifications

```bash
gh workflow run CD && gh run watch
curl -fsS https://<domaine>/api/health
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CD-02`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CD-02 d'Eterna : « Déploiement continu : chaque fusion sur main part sur la VM » (issue #47).

1. Lis CLAUDE.md, puis docs/tickets/CD-02-deploiement-continu.md en entier.
2. Vérifie que ces tickets sont fermés : CD-01, CI-03. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CD-02-deploiement-continu
   python3 scripts/kanban.py statut CD-02 "En cours"
4. Fais exactement ceci :
   1) Variables du dépôt (non secrètes) : `gh variable set DEMO_HOTE --body <IP ou domaine>`, `gh variable set DEMO_UTILISATEUR --body deploiement`, `gh variable set DEMO_DOMAINE --body <domaine>`.
   2) Environnement « demo » et ses secrets : `gh api -X PUT repos/{owner}/{repo}/environments/demo`, puis `gh secret set DEMO_CLE_SSH --env demo < eterna_actions` (clé privée de CD-01) et `gh secret set DEMO_EMPREINTE_SSH --env demo --body "$(ssh-keyscan -t ed25519 <hôte> 2>/dev/null | ssh-keygen -lf - | awk '{print $2}')"`. Supprimer ensuite la clé privée de ton poste.
   3) Ajouter `DOMAINE=` et `COOKIE_SECURE=` (sans valeur réelle) dans `.env.example`, avec un commentaire.
   4) Relire `.github/workflows/cd.yml` : déclenchement après la CI de main, test de fumée sur `/api/health`, retour arrière avec `gh workflow run CD -f ref=<commit>`.
   5) Premier déploiement : fusionner cette PR → onglet Actions → CD vert → `https://<domaine>` affiche l'interface.
   6) Tester le retour arrière une fois : `gh workflow run CD -f ref=<commit précédent>`.
   7) Ajouter les badges CI et CD en haut du README.
5. Contraintes : code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   gh workflow run CD && gh run watch
   curl -fsS https://<domaine>/api/health
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CD-02): <résumé> (#47) »
   - git push -u origin ci/CD-02-deploiement-continu
   - gh pr create --base main --title "ci(CD-02): Déploiement continu : chaque fusion sur main part sur la VM" avec le modèle de PR rempli et « Fixes #47 »
   - python3 scripts/kanban.py statut CD-02 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CD-02-deploiement-continu`
2. `gh pr create --base main --title "ci(CD-02): Déploiement continu : chaque fusion sur main part sur la VM"`, avec « Fixes #47 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
