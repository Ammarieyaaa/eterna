---
id: CD-01
ordre: 7
titre: Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement)
type: ci
domaine: CI/CD
labels: ci-cd
priorite: P0
branche: ci/CD-01-vm-demo
depend_de: CI-00
taille: M
maquette: 
figma: 
issue: 42
---

# [CD-01] Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | CI/CD | M (½ à 1 jour) | `ci/CD-01-vm-demo` |

**Dépend de** : CI-00 (Installer les outils du projet : CI/CD, tickets, maquettes, kanban)  
**Débloque** : CD-02

## Pourquoi

Le jury doit pouvoir voir le prototype en ligne, et la démo ne doit pas dépendre d'un ordinateur portable. Une VM avec Docker, un nom de domaine et HTTPS automatique suffit : c'est elle que le workflow `cd.yml` met à jour.

## Ce qu'il faut faire

1. Créer la VM : Ubuntu 24.04 LTS, 2 vCPU, 8 Go de RAM, 64 Go de disque (par exemple Azure for Students, taille B2ms). Ports ouverts : 22, 80, 443 seulement. Donner un nom DNS (Azure : « DNS name label », par exemple `eterna-tv5.<région>.cloudapp.azure.com`).
2. Écrire `infra/deploiement/preparer-vm.sh` (relançable sans risque) : mises à jour, Docker Engine et le plugin compose depuis le dépôt officiel de Docker, utilisateur `deploiement` (groupe docker, sans sudo), pare-feu ufw (22, 80, 443), connexion SSH par mot de passe désactivée, mises à jour de sécurité automatiques (unattended-upgrades), dossier `/opt/eterna`.
3. Clé de déploiement en lecture seule pour cloner le dépôt privé : sur la VM `ssh-keygen -t ed25519 -f ~/.ssh/eterna_depot -N ""`, ajouter la clé publique dans GitHub (Settings → Deploy keys, **sans** droit d'écriture), configurer `~/.ssh/config` pour github.com, puis `git clone git@github.com:Ammarieyaaa/eterna.git /opt/eterna`.
4. Créer `/opt/eterna/.env` depuis `.env.example`, avec des secrets forts (`openssl rand -base64 32`), `DOMAINE=<nom DNS>`, `MODE_DEMO=true`. Droits `600`. Ce fichier n'est jamais commité.
5. Clé SSH pour GitHub Actions : générer une paire dédiée sur ton poste (`ssh-keygen -t ed25519 -f eterna_actions -N ""`), mettre la clé publique dans `~deploiement/.ssh/authorized_keys`. La clé privée servira au ticket CD-02.
6. Premier lancement à la main : `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`, puis vérifier `https://<domaine>/api/health`.
7. Documenter dans `docs/deploiement.md` : la VM, les ports, où se trouve le `.env`, comment relancer, comment revenir en arrière, comment sauvegarder la base.

## Fichiers

- `infra/deploiement/preparer-vm.sh` : installation de la VM
- `docs/deploiement.md` : mode d'emploi du déploiement

## Règles éthiques concernées

- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.

## Critères d'acceptation

- [ ] `https://<domaine>/api/health` répond `{"statut":"ok"}` avec un certificat valide
- [ ] Seuls les ports 22, 80 et 443 répondent depuis internet (`nmap -Pn <domaine>`)
- [ ] La connexion SSH par mot de passe est refusée
- [ ] Le `.env` de la VM n'est nulle part dans le dépôt
- [ ] `docs/deploiement.md` permet à un autre membre de relancer la pile

## Tests et vérifications

```bash
bash -n infra/deploiement/preparer-vm.sh
shellcheck infra/deploiement/preparer-vm.sh
curl -fsS https://<domaine>/api/health
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CD-01`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CD-01 d'Eterna : « Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement) » (issue #42).

1. Lis CLAUDE.md, puis docs/tickets/CD-01-vm-demo.md en entier.
2. Vérifie que ces tickets sont fermés : CI-00. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c ci/CD-01-vm-demo
   python3 scripts/kanban.py statut CD-01 "En cours"
4. Fais exactement ceci :
   1) Créer la VM : Ubuntu 24.04 LTS, 2 vCPU, 8 Go de RAM, 64 Go de disque (par exemple Azure for Students, taille B2ms). Ports ouverts : 22, 80, 443 seulement. Donner un nom DNS (Azure : « DNS name label », par exemple `eterna-tv5.<région>.cloudapp.azure.com`).
   2) Écrire `infra/deploiement/preparer-vm.sh` (relançable sans risque) : mises à jour, Docker Engine et le plugin compose depuis le dépôt officiel de Docker, utilisateur `deploiement` (groupe docker, sans sudo), pare-feu ufw (22, 80, 443), connexion SSH par mot de passe désactivée, mises à jour de sécurité automatiques (unattended-upgrades), dossier `/opt/eterna`.
   3) Clé de déploiement en lecture seule pour cloner le dépôt privé : sur la VM `ssh-keygen -t ed25519 -f ~/.ssh/eterna_depot -N ""`, ajouter la clé publique dans GitHub (Settings → Deploy keys, **sans** droit d'écriture), configurer `~/.ssh/config` pour github.com, puis `git clone git@github.com:Ammarieyaaa/eterna.git /opt/eterna`.
   4) Créer `/opt/eterna/.env` depuis `.env.example`, avec des secrets forts (`openssl rand -base64 32`), `DOMAINE=<nom DNS>`, `MODE_DEMO=true`. Droits `600`. Ce fichier n'est jamais commité.
   5) Clé SSH pour GitHub Actions : générer une paire dédiée sur ton poste (`ssh-keygen -t ed25519 -f eterna_actions -N ""`), mettre la clé publique dans `~deploiement/.ssh/authorized_keys`. La clé privée servira au ticket CD-02.
   6) Premier lancement à la main : `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`, puis vérifier `https://<domaine>/api/health`.
   7) Documenter dans `docs/deploiement.md` : la VM, les ports, où se trouve le `.env`, comment relancer, comment revenir en arrière, comment sauvegarder la base.
5. Contraintes : règles éthiques 5 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   bash -n infra/deploiement/preparer-vm.sh
   shellcheck infra/deploiement/preparer-vm.sh
   curl -fsS https://<domaine>/api/health
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « ci(CD-01): <résumé> (#42) »
   - git push -u origin ci/CD-01-vm-demo
   - gh pr create --base main --title "ci(CD-01): Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement)" avec le modèle de PR rempli et « Fixes #42 »
   - python3 scripts/kanban.py statut CD-01 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin ci/CD-01-vm-demo`
2. `gh pr create --base main --title "ci(CD-01): Préparer la VM de démo (HTTPS, pare-feu, clé de déploiement)"`, avec « Fixes #42 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
