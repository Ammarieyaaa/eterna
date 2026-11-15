# Démarche éthique

Les cinq règles et les six angles sont résumés dans le [README](../README.md#démarche-éthique-à-360).

## Comment chaque règle se traduit dans le code

| Règle | Traduction technique |
|---|---|
| Jamais de clonage de voix | Aucune brique de synthèse vocale dans la chaîne de traitement. |
| Original jamais modifié | Stockage en écriture unique, empreinte SHA-256, couches dérivées séparées. |
| Droits inconnus, séquence bloquée | La recherche ne retourne que les séquences dont la fiche de droits est validée. |
| Contexte sourcé | La fiche culturelle exige une citation par affirmation, sinon elle reste vide. |
| Traitement en local | Tous les modèles tournent sur notre infrastructure ; aucun appel à un service d'IA externe. |

## Questions ouvertes

- Doublage par IA : non proposé pour l'instant. La position reste à arrêter en équipe.
- Droit à l'image et à la voix des personnes filmées : procédure de retrait à définir.
