# Démarche éthique

Les cinq règles et les six angles sont résumés dans le [README](../README.md#démarche-éthique-à-360).

## Comment chaque règle se traduit dans le code

| Règle | Traduction technique |
|---|---|
| Jamais de clonage de voix | Aucune brique de synthèse vocale dans la chaîne de traitement. |
| Original jamais modifié | Stockage en écriture unique, empreinte SHA-256, couches dérivées séparées. |
| Droits inconnus, séquence bloquée | La recherche ne retourne que les séquences dont la fiche de droits est validée. |
| Contexte sourcé | Titres et descriptions tirés de la transcription ou des informations de l'archive, jamais inventés. En perspective : une fiche culturelle qui exigera une citation par affirmation, sinon elle restera vide. |
| Traitement en local | Tous les modèles tournent sur notre infrastructure ; aucun appel à un service d'IA externe. |

## Décisions arrêtées

- **Pas de doublage par IA.** Eterna propose des sous-titres, jamais de doublage : aucune voix de témoin n'est clonée, imitée ni remplacée par une voix de synthèse. Décision de l'équipe pour la finale (novembre 2026), cohérente avec la règle « jamais de clonage de voix » et avec l'angle « Créateurs » (le travail des doubleurs n'est pas remplacé).
- **Droit à l'image et à la voix des personnes filmées.** L'archiveur déclare les accords séquence par séquence ; un accord manquant bloque la séquence. Toute personne peut demander un retrait : la séquence est bloquée immédiatement, l'équipe décide ensuite, et chaque décision est inscrite au journal (règle 10).
