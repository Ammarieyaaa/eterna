---
id: M-01
titre: Mesure 1 : taux d'erreur de la transcription en derja (WER)
type: mesure
domaine: Mesures
labels: prototype, langues, ia
priorite: P0
milestone: Finale – 25 nov
branche: mesure/M-01-wer-derja
depend_de: P-02 (fait)
taille: M (½ à 1 jour)
issue: 66
---

# [M-01] Mesure 1 : taux d'erreur de la transcription en derja (WER)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Finale – 25 nov | Mesures | M (½ à 1 jour) | `mesure/M-01-wer-derja` |

**Dépend de** : P-02 (fait)

## Pourquoi

C'est la question que le jury posera : « Quelle est la précision sur la derja ? ». Aujourd'hui, la réponse est « à mesurer », et la transcription de la derja n'est pas à la hauteur des attentes. Une mesure honnête, sur notre propre référence, compte plus qu'un chiffre publié sur de l'arabe standard. Elle décide aussi si l'on active LinTO pour la derja (PX-08, #199).

## Ce qui est déjà prêt

- Le script `notebooks/mesure_wer.py` : WER et CER, Whisper (réglages du pipeline) contre LinTO (`linagora/linto-asr-ar-tn-0.1`), normalisation décrite dans `docs/mesures.md`.
- Le branchement de LinTO dans le pipeline : `WHISPER_MODELE_DERJA`, sans changer le code.

## Ce qui reste à faire

1. **Le corpus (équipe)** : environ 5 minutes de derja, en plusieurs extraits, **enregistrés avec l'accord** des personnes (par exemple pendant les entretiens). Varier : une à trois voix, un peu de français mêlé, un enregistrement ancien si possible.
2. **La référence (équipe, deux personnes)** : transcrire chaque extrait à la main, avec les conventions de `notebooks/mesure_wer.py` (derja en écriture arabe, mots français en lettres latines, nombres en chiffres, `[inaudible]` entre crochets). La seconde personne relit.
3. **LinTO** : le télécharger dans le volume `modeles`, et **vérifier sa licence** (usage commercial ?) avant toute activation dans le produit.
4. **Lancer la mesure** dans le conteneur du worker (commande dans `docs/mesures.md`, Mesure 1). Corpus et sorties **hors du dépôt**.
5. **Publier** dans `docs/mesures.md` et le README : WER, CER, détail des erreurs, durée de traitement, machine, date, limites (5 minutes, deux voix : un ordre de grandeur, pas un classement).

## Critères d'acceptation

- [ ] Même référence pour les deux modèles, relue par deux personnes
- [ ] Tableau recopié tel que le script l'imprime, avec la date et la machine
- [ ] Aucun audio ni aucune transcription de référence dans le dépôt
- [ ] Licence de LinTO vérifiée et écrite dans `docs/choix-des-modeles.md`

## Règles

5 (tout en local), 6 (rien n'est publié sans relecture).
