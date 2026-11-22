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

1. **Sources.** Pour une séquence visible :
   - la transcription minutée (une source par ligne, `0:12`) ;
   - les informations du dépôt (lieu, année, titre de l'archive) ;
   - 2 ou 3 articles de Wikipédia en français, trouvés avec le lieu, l'année et les
     mots-clés **déjà publiés**. Seuls ces termes de recherche partent vers Wikipédia,
     jamais la transcription ni la vidéo (règle 5). Wikipédia injoignable : on continue
     avec les sources de l'archive.
2. **Rédaction.** Le modèle local (service `llm`, P-12) écrit au plus 4 phrases. Pour
   chacune : la source et un passage **recopié mot pour mot** de cette source.
3. **Vérification.** Une phrase est rejetée si la citation ne se trouve pas dans la source,
   si elle contient une année ou un nom propre absent de la source, ou si ses mots ne
   viennent pas de la source. Aucune phrase retenue : « Pas assez de sources pour
   expliquer cette séquence ».
4. **Parcours.** Le créateur demande la fiche depuis la fiche séquence (onglet
   « Contexte »). Préparée par le worker (environ une minute sur processeur).
   Marquée « Produite par l'IA, non relue par l'archiveur ». Visible seulement par le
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
- **Règle 2.** Couche séparée, marquée « produite par IA » ; la séquence n'est pas modifiée.
- **Règle 4.** Rien n'est utilisé pour entraîner un modèle.
- **Règle 5.** Rédaction par le modèle local ; seuls des termes de recherche publics sortent.
- **Règle 7.** Chaque phrase cite sa source, vérifiée mot pour mot ; sinon rien.
- **Règle 12.** Demande, préparation et retrait au journal.

## Critères d'acceptation

- [x] Une phrase dont la citation n'est pas dans la source est rejetée
- [x] Une année ou un nom propre absent de la source est rejeté
- [x] Aucune phrase valable : message « Pas assez de sources », pas d'erreur
- [x] Wikipédia injoignable : sources de l'archive seulement, pas d'erreur
- [x] Modèle injoignable : état d'erreur avec « Réessayer »
- [x] Seul un créateur connecté demande ; la fiche n'est visible que de lui, de l'archiveur et de l'équipe
- [x] L'archiveur retire une fiche ; plus aucune fiche ensuite pour cette séquence
- [x] Demande, préparation et retrait au journal
- [x] États chargement, vide et erreur dans l'onglet

## Tests et vérifications

```bash
cd backend && pytest tests/test_fiches_culturelles.py
PYTHONPATH=backend:worker python -m pytest -q worker/tests/test_fiche_culturelle.py
cd frontend && npm run lint && npm run typecheck && npm test
```
