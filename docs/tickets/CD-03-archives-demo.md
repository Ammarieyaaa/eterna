---
id: CD-03
ordre: 30
titre: Charger les archives de démo sur la VM (avec l'accord des intervenants)
type: feat
domaine: Pipeline IA
labels: prototype, pitch, éthique
priorite: P0
branche: feat/CD-03-archives-demo
depend_de: CD-02, C10
taille: M
maquette: 
figma: 
issue: 65
---

# [CD-03] Charger les archives de démo sur la VM (avec l'accord des intervenants)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Pipeline IA | M (½ à 1 jour) | `feat/CD-03-archives-demo` |

**Dépend de** : CD-02 (Déploiement continu : chaque fusion sur main part sur la VM), C10 (Signer et publier)  
**Débloque** : —

## Pourquoi

La démo ne doit jamais dépendre d'un calcul en direct. Les témoignages enregistrés avec l'accord des intervenants sont traités à l'avance sur la VM, vérifiés et signés par un membre de l'équipe dans l'interface, comme le ferait un vrai archiveur.

## Ce qu'il faut faire

1. `scripts/charger_demo.py` : lit un dossier local **hors du dépôt** (par exemple `~/eterna-demo/`) avec les vidéos et un `demo.json` (titre, année, lieu, langues, description, `accord_ecrit: true`, intervenant). Se connecte avec le compte archiveur de démo (variables d'environnement), envoie chaque fichier à `POST /archives` avec les options de l'IA, puis suit `/preparation` jusqu'à la fin.
2. Seulement les enregistrements faits avec l'accord des intervenants (un chercheur, un documentaliste en chef). Le script refuse une entrée sans `accord_ecrit: true`.
3. Vérification et signature dans l'interface (C7, C10) par un membre de l'équipe : on ne contourne pas la règle « rien n'est publié sans signature ».
4. Vérifier la requête de démo : « un archiviste qui explique pourquoi des recherches sont abandonnées » → la séquence du documentaliste en chef en premier, phrase surlignée.
5. Sauvegarde de la démo : `pg_dump` et copie des buckets MinIO, gardés hors dépôt ; procédure de restauration en moins de 5 minutes dans `docs/deploiement.md`.

## Fichiers

- `scripts/charger_demo.py` : envoi des archives de démo
- `docs/deploiement.md` : sauvegarde et restauration de la démo

## Règles éthiques concernées

- **Règle 2.** L'original n'est jamais modifié : transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.
- **Règle 9.** Rien n'est publié sans la signature de l'archiveur (case, nom, code) ; la signature crée une attestation datée, inscrite au journal.

## Critères d'acceptation

- [ ] Aucune vidéo ni audio dans le dépôt (le job Garde-fous le vérifie)
- [ ] Une entrée sans accord écrit est refusée par le script
- [ ] Les séquences de démo sont publiées par une vraie signature dans l'interface
- [ ] La requête de démo renvoie la séquence du documentaliste en chef en premier
- [ ] La démo peut être restaurée en moins de 5 minutes

## Tests et vérifications

- Test du script avec un `demo.json` sans accord → refus

```bash
python3 scripts/charger_demo.py --help
curl -fsS 'https://<domaine>/api/recherche?q=un+archiviste+qui+explique+pourquoi+des+recherches+sont+abandonnées' | head
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket CD-03`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket CD-03 d'Eterna : « Charger les archives de démo sur la VM (avec l'accord des intervenants) » (issue #65).

1. Lis CLAUDE.md, puis docs/tickets/CD-03-archives-demo.md en entier.
2. Vérifie que ces tickets sont fermés : CD-02, C10. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c feat/CD-03-archives-demo
   python3 scripts/kanban.py statut CD-03 "En cours"
4. Fais exactement ceci :
   1) `scripts/charger_demo.py` : lit un dossier local **hors du dépôt** (par exemple `~/eterna-demo/`) avec les vidéos et un `demo.json` (titre, année, lieu, langues, description, `accord_ecrit: true`, intervenant). Se connecte avec le compte archiveur de démo (variables d'environnement), envoie chaque fichier à `POST /archives` avec les options de l'IA, puis suit `/preparation` jusqu'à la fin.
   2) Seulement les enregistrements faits avec l'accord des intervenants (un chercheur, un documentaliste en chef). Le script refuse une entrée sans `accord_ecrit: true`.
   3) Vérification et signature dans l'interface (C7, C10) par un membre de l'équipe : on ne contourne pas la règle « rien n'est publié sans signature ».
   4) Vérifier la requête de démo : « un archiviste qui explique pourquoi des recherches sont abandonnées » → la séquence du documentaliste en chef en premier, phrase surlignée.
   5) Sauvegarde de la démo : `pg_dump` et copie des buckets MinIO, gardés hors dépôt ; procédure de restauration en moins de 5 minutes dans `docs/deploiement.md`.
5. Contraintes : règles éthiques 2, 5, 9 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   python3 scripts/charger_demo.py --help
   curl -fsS 'https://<domaine>/api/recherche?q=un+archiviste+qui+explique+pourquoi+des+recherches+sont+abandonnées' | head
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « feat(CD-03): <résumé> (#65) »
   - git push -u origin feat/CD-03-archives-demo
   - gh pr create --base main --title "feat(CD-03): Charger les archives de démo sur la VM (avec l'accord des intervenants)" avec le modèle de PR rempli et « Fixes #65 »
   - python3 scripts/kanban.py statut CD-03 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin feat/CD-03-archives-demo`
2. `gh pr create --base main --title "feat(CD-03): Charger les archives de démo sur la VM (avec l'accord des intervenants)"`, avec « Fixes #65 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
