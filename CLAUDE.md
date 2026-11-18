# CLAUDE.md — Eterna

Contexte du projet pour Claude Code. À lire avant chaque ticket.

## Le projet

Eterna est une plateforme d'archives audiovisuelles pour la francophonie, préparée pour le hackathon **IA Éthique 360** (OIF, JEI INSAT, Tunis).

- **Archiveurs** (familles, fonds, radios, télévisions) : ils déposent des vidéos. L'IA les prépare (restauration, transcription, sous-titres, découpage en séquences), puis l'archiveur vérifie, fixe les prix et signe avant toute publication.
- **Créateurs** (réalisateurs, documentaristes, enseignants) : ils retrouvent une séquence par une recherche en langage naturel, puis obtiennent une licence : documentaire, réseaux sociaux, ou éducation gratuite sur justificatif.
- **Admin** (équipe Eterna) : demandes éducation, nouveaux archiveurs, signalements et retraits, finances, journal.
- Le grand public **n'est pas** un acteur de la plateforme.

Échéances : **demi-finale le 21 novembre**, **finale le 25 novembre**.

## Règles éthiques (elles passent avant tout)

1. **Droits inconnus = séquence bloquée.** Une séquence non validée par l'archiveur n'apparaît jamais dans la recherche.
2. **L'original n'est jamais modifié.** Transcription, sous-titres et restauration sont des couches séparées, marquées « produit par IA ».
3. **Aucune voix clonée** sans l'accord de la personne ; sous-titres par défaut.
4. **Aucune archive ne sert à entraîner un modèle** sans accord séparé.
5. **Traitement local.** Aucune archive n'est envoyée à un fournisseur d'IA tiers.
6. **Toute transcription est « non relue »** tant que l'archiveur ne l'a pas validée.
7. **Le contexte est sourcé, jamais inventé.**
8. **L'archiveur choisit ce que fait l'IA au dépôt**, puis valide tout.
9. **Rien n'est publié sans la signature de l'archiveur** (case, nom, code). La signature crée une attestation datée, inscrite au journal.
10. **Une demande de retrait bloque la séquence immédiatement.** L'équipe décide ensuite et chaque décision est inscrite au journal.
11. **Commission transparente :** 70 % pour l'archiveur, 30 % pour Eterna, visible des deux côtés.
12. **Le journal ne peut pas être modifié :** on ajoute, on n'efface jamais.

Si une demande contredit une règle, arrête-toi et signale-le au lieu de coder.

## Stack

| Partie | Outils |
|---|---|
| Interface | Next.js 15 (App Router), React 19, TypeScript, Tailwind, `frontend/` |
| API | FastAPI, Pydantic, SQLAlchemy 2, Alembic, `backend/` |
| Données | PostgreSQL 16 + pgvector |
| Fichiers | MinIO (compatible S3), liens signés à durée courte |
| Tâches | Redis + RQ, `worker/` |
| IA (en local) | FFmpeg (restauration), faster-whisper (transcription), PySceneDetect (découpage), embeddings multilingues E5 / BGE-M3 (recherche), modèle local via Ollama (titres, descriptions, contexte) |
| Lancement | Docker Compose (`docker-compose.yml`) |

Le worker partage les modèles SQLAlchemy de `backend/app/models/`.

## Conventions

- **Langue :** code, noms de fichiers, variables, commentaires, messages d'erreur et textes d'interface **en français**, comme le reste du dépôt.
- **Argent :** montants en **millimes** (entiers). 90 DT = `90000`. Jamais de `float` pour l'argent.
- **Identifiants :** UUID. **Dates :** UTC.
- **Interface :** la maquette Figma fait foi (textes, ordre des blocs, couleurs, polices, espacements). Le jaune `#F5D547` est réservé aux sous-titres sur la vidéo. Les jetons de couleur sont dans `frontend/src/styles/tokens.css` (à aligner sur la maquette dans le ticket S-03).
- **États d'écran :** toujours prévoir chargement, vide et erreur (message en français et bouton « Réessayer »).
- **Accessibilité :** utilisable au clavier, focus visible, contrastes AA, lisible à 1440 px et à 1024 px.

## Sécurité

- Mots de passe hachés avec Argon2 ; session dans un cookie `HttpOnly`, `Secure`, `SameSite=Lax`.
- Chaque route vérifie **le rôle et la propriété** (un archiveur ne voit que ses archives).
- Original stocké tel quel, avec son empreinte SHA-256 ; seuls des liens signés sortent de MinIO.
- Limitation de débit sur la connexion et le dépôt ; CORS limité à l'interface.
- Conteneurs sans root ; ports liés à `127.0.0.1`.
- **Jamais dans le dépôt :** secrets, `.env`, vidéos, audios, notes vocales d'entretien, images générées pour la maquette.

## Travailler sur un ticket

Les tickets sont des issues GitHub (dépôt `Ammarieyaaa/eterna`). Chaque issue contient tout : dépendances, maquette, étapes, critères d'acceptation et règles concernées.

1. Lire le ticket : `gh issue view <numéro>`. Ignorer les étapes qui citent `docs/tickets/`, `docs/maquettes/*.jpg` ou `scripts/kanban.py` : ces fichiers ne sont pas dans le dépôt.
2. Vérifier que les tickets dont il « dépend » sont fermés. Sinon, s'arrêter et dire lequel bloque.
3. Maquette : utiliser le lien Figma du ticket (le numéro de nœud est indiqué). Ouvrir Figma une seule fois par écran.
4. Branche : `git switch main && git pull --ff-only && git switch -c <branche du ticket>` (`feat/B3-fiche-sequence`, `chore/CI-00-…`).
5. Rester dans le périmètre du ticket. Si un autre fichier doit changer, l'expliquer dans la PR.
6. Vérifier avant de livrer :
   ```bash
   cd backend && pytest
   cd frontend && npm run build
   docker compose up -d
   ```
   (Lancer aussi `lint`, `typecheck` et `test` côté interface dès que ces scripts existent.)
7. Livrer :
   - commits `feat(B3): <résumé> (#59)` (ou `fix`, `chore`, `docs`) ;
   - `git push -u origin <branche>` ;
   - `gh pr create --base main` avec « Fixes #<numéro> » et une capture d'écran à côté de la maquette ;
   - **ne jamais fusionner soi-même** : un autre membre relit et fusionne.

## Priorité pour la demi-finale (21 nov)

Le parcours de démo passe avant tout le reste : **déposer une courte vidéo → transcription et sous-titres → la retrouver par une recherche en langage naturel → fiche séquence**.

Socle : S-01, S-02, S-03. Pipeline : P-01, P-02, P-03, P-06, P-08. Écrans : C3, C4, B1, B2, B3.

## Transparence

Une partie du code est écrite avec l'aide d'assistants d'IA, puis relue et testée par l'équipe. Chaque membre doit pouvoir expliquer le code qu'il a livré.

## CI/CD et branche main

- `main` est protégée : on ne pousse jamais directement dessus, tout passe par une PR.
- Une PR ne peut être fusionnée que si la CI est verte (`.github/workflows/ci.yml`), sans conflit, et relue par un autre membre.
- La CI ne teste que la partie modifiée (API, worker, interface) ; les images Docker sont construites après la fusion sur `main`.
- Fusion en **squash** ; la branche est gardée après la fusion.
- En cas de conflit, c'est l'auteur de la PR qui le résout sur sa branche (bouton « Update branch », ou `git pull origin main`), puis repousse.
- Après une fusion, ne plus coder sur la même branche : repartir de `main` à jour pour le ticket suivant.
- Les fichiers des tickets sont aussi dans `docs/tickets/`, et les maquettes écran par écran dans `docs/maquettes/*.jpg`.
