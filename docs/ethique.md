# Démarche éthique

Les cinq règles et les six angles sont résumés dans le [README](../README.md#démarche-éthique-à-360).

## Comment chaque règle se traduit dans le code

| Règle | Traduction technique |
|---|---|
| Jamais de clonage de voix | Aucune brique de synthèse vocale dans la chaîne de traitement. |
| Original jamais modifié | Stockage en écriture unique, empreinte SHA-256, couches dérivées séparées. |
| Droits inconnus, séquence bloquée | La recherche ne retourne que les séquences dont la fiche de droits est validée. |
| Contexte sourcé | Titres et descriptions proposés à partir de la transcription ou des informations de l'archive, marqués IA et à valider par l'archiveur. Le modèle peut se tromper ou inventer (12 propositions sur 20 avec une erreur claire au contrôle de la mesure M-05) : c'est un point encore ouvert. Fiche culturelle (P-15) : une source et un passage recopié par phrase, vérifiés mot pour mot (années et noms propres compris), sinon la phrase est rejetée ; aucune phrase valable, la fiche reste vide. |
| Traitement en local | Tous les modèles tournent sur notre infrastructure ; aucun appel à un service d'IA externe. La fiche culturelle cherche sur Wikipédia (qui n'est pas un service d'IA) avec des termes déjà publiés ; la transcription et la vidéo ne sortent pas. |

## Fiche culturelle : demandée par le créateur, contrôlée par l'archiveur

La fiche culturelle (P-15) est préparée à la demande du créateur, après la signature :
l'archiveur ne la relit pas avant qu'elle soit montrée. Pour rester dans l'esprit des
règles 6 et 9, elle n'est **jamais publique** :

- elle n'est montrée qu'au créateur qui l'a demandée, à l'archiveur de la séquence et à
  l'équipe, marquée « préparée par l'IA, non relue par l'archiveur » ;
- l'archiveur voit toutes les fiches de ses séquences et peut les retirer ; ensuite, plus
  aucune fiche n'est préparée pour cette séquence ;
- demande, préparation et retrait sont inscrits au journal (règle 12) ;
- la séquence elle-même n'est jamais modifiée (règle 2).

## Questions ouvertes

- Doublage par IA : non proposé pour l'instant. La position reste à arrêter en équipe.
- Droit à l'image et à la voix des personnes filmées : procédure de retrait à définir.
