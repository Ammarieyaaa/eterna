---
id: P-15
ordre: 63
titre: Pipeline · Fiche culturelle sourcée, à la demande du créateur
type: feat
domaine: Pipeline IA
labels: prototype, ia, éthique
priorite: P1
branche: feat/P-15-fiche-culturelle
depend_de: P-12, B3
taille: L
maquette: 
figma: 
issue: 209
---

# [P-15] Pipeline · Fiche culturelle sourcée, à la demande du créateur

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P1** | Finale – 25 nov | Pipeline IA | L (1 jour) | `feat/P-15-fiche-culturelle` |

**Dépend de** : P-12 (modèle de langue local), B3 (fiche séquence)

## Pourquoi

Un créateur qui trouve une séquence veut comprendre ce qu'il voit : de quel lieu, de quelle
époque, de quelle pratique il s'agit. La fiche culturelle l'explique en quelques phrases,
**chacune appuyée sur une source citée**. Sans source, elle ne dit rien (règle 7).

## Ce qu'il faut faire

> **Révisé le 22 novembre.** La première version faisait rédiger le modèle local : des
> contresens passaient la vérification mot à mot (voir `docs/ethique.md`).

1. **Glossaire.** Pour chaque sujet : la première phrase de son article de Wikipédia en
   français, recopiée, avec sa révision, et les formes sous lesquelles il est cité
   (`scripts/glossaire_culturel_sujets.tsv`, `scripts/construire_glossaire_culturel.py`).
2. **Repérage.** En local et sans réseau, dans la transcription : mots entiers, accents et
   ponctuation ignorés. En arabe, voyelles ignorées, article et particules collés admis. Au plus 4 repères, dans l'ordre où ils sont cités.
3. **Affichage.** Chaque repère donne sa phrase, sa source et le passage minuté où le sujet
   est cité. Aucun sujet reconnu : « Pas assez de sources pour expliquer cette séquence ».
4. **Parcours.** Le créateur demande la fiche depuis la fiche séquence (onglet
   « Contexte »). Préparée par le worker (quelques secondes).
   Marquée « Automatique, non relue par l'archiveur ». Visible seulement par le
   créateur qui l'a demandée et par l'archiveur de la séquence (et l'équipe).
5. **Contrôle de l'archiveur.** Il voit les fiches de ses séquences et peut les retirer.
   Après un retrait, plus aucune fiche ne peut être préparée pour cette séquence.
   Demande, préparation et retrait sont inscrits au journal.

## Fichiers

- `backend/app/models/fiches_culturelles.py`, migration `0012_fiche_culturelle.py`
- `backend/app/api/fiches_culturelles.py` : demander, lire, retirer
- `worker/pipelines/fiche_culturelle.py`, `worker/fiche_culturelle.py` (tâche RQ)
- `frontend/src/app/(site)/sequences/[id]/ContexteCulturel.tsx`
- Tests : `backend/tests/test_fiches_culturelles.py`, `worker/tests/test_fiche_culturelle.py`,
  test de l'onglet côté interface

## Règles éthiques concernées

- **Règle 1.** Seulement pour une séquence visible.
- **Règle 2.** Couche séparée, marquée « automatique » ; la séquence n'est pas modifiée.
- **Règle 4.** Rien n'est utilisé pour entraîner un modèle.
- **Règle 5.** Repérage local ; rien ne sort.
- **Règle 7.** Phrases recopiées de leur source, jamais générées ; sinon rien.
- **Règle 12.** Demande, préparation et retrait au journal.

## Critères d'acceptation

- [x] Chaque phrase affichée est celle du glossaire, au caractère près
- [x] Aucun sujet reconnu : message « Pas assez de sources », pas d'erreur
- [x] Aucun appel réseau pendant la préparation
- [x] Une fiche vide peut être refaite
- [x] Seul un créateur connecté demande ; la fiche n'est visible que de lui, de l'archiveur et de l'équipe
- [x] L'archiveur retire une fiche ; plus aucune fiche ensuite pour cette séquence
- [x] Demande, préparation et retrait au journal
- [x] États chargement, vide et erreur dans l'onglet
- [x] Sujets reconnus aussi en écriture arabe (transcription de la derja)
- [x] PDF du créateur, protégé contre la modification, avec code et empreinte au journal
- [x] Page publique `/verifier` : code ou fichier ; fiche retirée, document « plus valable »

## Tests et vérifications

```bash
cd backend && pytest tests/test_fiches_culturelles.py
PYTHONPATH=backend:worker python -m pytest -q worker/tests/test_fiche_culturelle.py
cd frontend && npm run lint && npm run typecheck && npm test
```
