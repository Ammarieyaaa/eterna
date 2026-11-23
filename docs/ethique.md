# Démarche éthique

Les cinq règles et les six angles sont résumés dans le [README](../README.md#démarche-éthique-à-360).

## Comment chaque règle se traduit dans le code

| Règle | Traduction technique |
|---|---|
| Jamais de clonage de voix | Aucune brique de synthèse vocale dans la chaîne de traitement. |
| Original jamais modifié | Stockage en écriture unique, empreinte SHA-256, couches dérivées séparées. |
| Droits inconnus, séquence bloquée | La recherche ne retourne que les séquences dont la fiche de droits est validée. |
| Contexte sourcé | Titres et descriptions proposés à partir de la transcription ou des informations de l'archive, marqués IA et à valider par l'archiveur. Le modèle peut se tromper ou inventer (12 propositions sur 20 avec une erreur claire au contrôle de la mesure M-05) : c'est un point encore ouvert. Fiche culturelle (P-15) : aucun texte généré. Phrases de Wikipédia recopiées, pour les seuls sujets d'un glossaire cités dans la transcription, avec le passage ; sinon la fiche reste vide. |
| Traitement en local | Tous les modèles tournent sur notre infrastructure ; aucun appel à un service d'IA externe. La fiche culturelle utilise un glossaire local : aucune requête ne part. |

## Fiche culturelle : demandée par le créateur, contrôlée par l'archiveur

La fiche culturelle (P-15) est préparée à la demande du créateur, après la signature.
Depuis PX-05, **rien n'en est montré au créateur avant la validation de l'archiveur**
(règles 6 et 9), et elle n'est **jamais publique** :

- une fiche prête attend l'archiveur de la séquence (ou l'équipe) ; le créateur sait
  seulement qu'elle est en relecture, sans en voir aucun repère ni pouvoir la télécharger ;
- l'archiveur relit chaque repère, avec le passage où le sujet est cité, et écarte ceux qui
  ne conviennent pas ; un repère écarté n'est jamais montré. S'il les écarte tous, la fiche
  reste vide et n'est pas refaite ;
- une fois validée, elle n'est montrée qu'au créateur qui l'a demandée, marquée
  « préparée automatiquement, sources citées, relue et validée par l'archiveur » ;
- l'archiveur peut aussi retirer toutes les fiches de ses séquences ; ensuite, plus aucune
  fiche n'est préparée pour cette séquence ;
- demande, préparation, validation et retrait sont inscrits au journal (règle 12) ;
- la séquence elle-même n'est jamais modifiée (règle 2).

Une fois la fiche validée, le créateur peut la télécharger en PDF. La protection du fichier contre la modification se
contourne : la preuve est au journal, qui garde le code et l'empreinte SHA-256 de chaque
fichier émis. La page publique `/verifier` ne dit jamais qui a demandé le document, et ne
montre plus son contenu si la fiche est retirée ou si la séquence n'est plus visible
(règle 10). Seul le détenteur du code, qui ne se devine pas, peut lire ce contenu : « jamais
publique » veut dire jamais listée ni cherchable, mais le créateur peut transmettre son PDF.

## Fiche culturelle : pourquoi l'IA n'y écrit rien

La première version faisait rédiger le modèle local, avec une citation vérifiée mot à mot.
Le 22 novembre, 15 passages réels l'ont invalidée : 7 fiches vides, aucune utile, et des
contresens qui passaient la vérification (« La Tunisie est la capitale économique et
commerciale de la Tunisie »). Vérifier les mots ne vérifie pas le sens. La fiche ne fait
donc plus que repérer et recopier.

Sur les 96 séquences de démo : 49 ont au moins un repère, 83 en tout, relus par un assistant
d'IA sans contresens relevé (pas encore par un humain). Le glossaire a été construit sur ces
archives, puis complété après avoir vu qu'une vidéo en derja n'y trouvait rien (formes en
écriture arabe, sujets du quotidien tunisien) : ce score est donc optimiste et ne dit rien
d'autres archives. Même complété, il laisse 2 des 4 séquences de cette vidéo sans repère.
Le 23 novembre, le glossaire est passé de 90 à 147 sujets (villes et sites, plats,
artisanat, fêtes, figures de l'histoire, de la musique et du sport). Rejoué sur 220
transcriptions de derja de TunSwitch et 2 024 phrases de FLORES (français et derja) : un
seul nouveau repère, juste (la chicha dans un souk), aucun faux déclenchement. Les phrases
ajoutées restent à relire par l'équipe. Les mots arabes qui ont un autre sens courant (زيتونة, الافريقي, المولد, بريكة) ne valent
pas seuls, quitte à manquer un sujet. Le repérage dépend de la transcription et
peut se tromper de sujet, d'où le passage affiché et le retrait par l'archiveur.

## Décisions arrêtées

- **Pas de doublage par IA.** Eterna propose des sous-titres, jamais de doublage : aucune voix de témoin n'est clonée, imitée ni remplacée par une voix de synthèse. Décision de l'équipe pour la finale (novembre 2026), cohérente avec la règle « jamais de clonage de voix » et avec l'angle « Créateurs » (le travail des doubleurs n'est pas remplacé).
- **Droit à l'image et à la voix des personnes filmées.** L'archiveur déclare les accords séquence par séquence ; un accord manquant bloque la séquence. Toute personne peut demander un retrait : la séquence est bloquée immédiatement, l'équipe décide ensuite, et chaque décision est inscrite au journal (règle 10).
