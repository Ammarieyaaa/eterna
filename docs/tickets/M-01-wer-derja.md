---
id: M-01
ordre: 31
titre: Mesure 1 : taux d'erreur de la transcription en derja (WER)
type: mesure
domaine: Mesures
labels: prototype, langues, ia
priorite: P0
branche: mesure/M-01-wer-derja
depend_de: P-02
taille: M
maquette: 
figma: 
issue: 66
---

# [M-01] Mesure 1 : taux d'erreur de la transcription en derja (WER)

| Priorité | Milestone | Domaine | Taille | Branche |
|---|---|---|---|---|
| **P0** | Demi-finale – 21 nov | Mesures | M (½ à 1 jour) | `mesure/M-01-wer-derja` |

**Dépend de** : P-02 (Pipeline · Transcription avec timecodes (faster-whisper))  
**Débloque** : —

## Pourquoi

La note technique de la phase 1 était de 1/10. Des chiffres mesurés, avec leur méthode, montrent un vrai travail. On compare Whisper à un modèle adapté au tunisien sur 5 minutes transcrites à la main.

## Ce qu'il faut faire

1. Choisir 5 minutes de derja dans les enregistrements faits avec accord ; les transcrire à la main (référence), relues par deux personnes.
2. `notebooks/mesure_wer.py` : WER avec jiwer, normalisation (minuscules, ponctuation, chiffres), pour `WHISPER_MODELE` et pour le modèle LinTO adapté au tunisien cité dans `docs/sources.md` (arXiv 2504.02604). Vérifier le nom exact du modèle sur Hugging Face avant de l'utiliser.
3. Les audios et la référence restent hors du dépôt ; seuls le script et les chiffres sont commités.
4. `docs/mesures.md` : tableau (modèle, WER, durée de traitement, machine), date, méthode, limites. Section « Mesures » dans le README.

## Fichiers

- `notebooks/mesure_wer.py` : calcul du WER
- `docs/mesures.md` : résultats et méthode
- `README.md` : section Mesures

## Règles éthiques concernées

- **Règle 5.** Traitement local : aucune archive n'est envoyée à un fournisseur d'IA tiers.

## Critères d'acceptation

- [ ] Le WER des deux modèles est mesuré sur la même référence
- [ ] La méthode et la machine sont décrites
- [ ] Aucun audio ni transcription de référence dans le dépôt
- [ ] Aucun chiffre inventé : ce qui n'est pas mesuré est écrit « à mesurer »

## Tests et vérifications

- Test unitaire de la normalisation du texte

```bash
python3 notebooks/mesure_wer.py --help
```

## Prompt pour Claude Code

Raccourci : dans Claude Code, tape `/ticket M-01`. Prompt complet, si tu préfères le coller :

```text
Tu travailles sur le ticket M-01 d'Eterna : « Mesure 1 : taux d'erreur de la transcription en derja (WER) » (issue #66).

1. Lis CLAUDE.md, puis docs/tickets/M-01-wer-derja.md en entier.
2. Vérifie que ces tickets sont fermés : P-02. Si l'un d'eux est encore ouvert, arrête-toi et dis-moi lequel bloque.
3. Prépare la branche et la carte :
   git switch main && git pull --ff-only && git switch -c mesure/M-01-wer-derja
   python3 scripts/kanban.py statut M-01 "En cours"
4. Fais exactement ceci :
   1) Choisir 5 minutes de derja dans les enregistrements faits avec accord ; les transcrire à la main (référence), relues par deux personnes.
   2) `notebooks/mesure_wer.py` : WER avec jiwer, normalisation (minuscules, ponctuation, chiffres), pour `WHISPER_MODELE` et pour le modèle LinTO adapté au tunisien cité dans `docs/sources.md` (arXiv 2504.02604). Vérifier le nom exact du modèle sur Hugging Face avant de l'utiliser.
   3) Les audios et la référence restent hors du dépôt ; seuls le script et les chiffres sont commités.
   4) `docs/mesures.md` : tableau (modèle, WER, durée de traitement, machine), date, méthode, limites. Section « Mesures » dans le README.
5. Contraintes : règles éthiques 5 de CLAUDE.md (elles passent avant tout) ; code, noms de fichiers et commentaires en français, comme le reste du dépôt ; aucun secret, aucune vidéo, aucun audio dans le dépôt ; reste dans le périmètre du ticket ; si un autre fichier doit changer, explique pourquoi dans la PR.
6. Vérifie, et corrige jusqu'à ce que tout passe :
   python3 notebooks/mesure_wer.py --help
   Coche dans le fichier du ticket les critères d'acceptation remplis.
7. Livre :
   - commits « mesure(M-01): <résumé> (#66) »
   - git push -u origin mesure/M-01-wer-derja
   - gh pr create --base main --title "mesure(M-01): Mesure 1 : taux d'erreur de la transcription en derja (WER)" avec le modèle de PR rempli et « Fixes #66 »
   - python3 scripts/kanban.py statut M-01 "En revue"
   - ne fusionne pas toi-même : donne-moi le lien de la PR pour la relecture
```

## Pour finir le ticket

1. `git push -u origin mesure/M-01-wer-derja`
2. `gh pr create --base main --title "mesure(M-01): Mesure 1 : taux d'erreur de la transcription en derja (WER)"`, avec « Fixes #66 » dans la description
3. Un autre membre relit et fusionne. La carte passe « En revue » à l'ouverture de la PR, puis « Fait » à la fusion (ticket CI-04).
