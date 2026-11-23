# Choix des modèles d'IA — justification et performances

Pourquoi chaque modèle a été choisi, avec ses performances **publiées** et les nôtres
(**à mesurer** tant que la mesure n'est pas faite, voir [`mesures.md`](mesures.md)).

Vérifié le 20 novembre 2026, sur les sources listées en bas de page. Les réglages décrits
sont ceux du code (`worker/pipelines/`, `backend/app/services/embeddings.py`,
`docker-compose.yml`).

## Comment lire ce document

- **Chiffres publiés** : mesurés par les auteurs du modèle, sur **leurs** jeux de test
  (anglais, français, arabe standard…). Ils servent à comparer des modèles entre eux, pas à
  prédire le résultat sur nos archives (derja, wolof, enregistrements anciens).
- **Nos chiffres** : seulement ceux de [`mesures.md`](mesures.md), sortis d'un script du
  dépôt. **Aucun chiffre n'est écrit à la main.** M-01 à M-03 sont mesurées depuis le 22 novembre 2026.
- **WER** (taux d'erreur sur les mots) : plus bas = mieux. **MRR@10** et **nDCG@10** (qualité
  d'un classement de recherche) : plus haut = mieux, sur 100.

## Les quatre critères, dans l'ordre

1. **Traitement local (règle 5).** Le modèle tourne sur nos machines, sans réseau
   (`local_files_only`). Aucune archive n'est envoyée à un service d'IA extérieur.
2. **Licence compatible avec des licences payantes.** Eterna vend des licences : un modèle
   « non commercial » est exclu, même s'il est meilleur.
3. **Processeur seul (CPU).** Pas de carte graphique pour la démo ni sur la VM : modèle
   petit, quantifié (int8 ou 4 bits) et moteur d'inférence optimisé.
4. **Langues de la francophonie** : français, arabe, et autant que possible wolof, créole
   haïtien, lingala.

## Résumé

| Rôle | Modèle retenu | Licence | Taille | Écarté | Pourquoi |
|---|---|---|---|---|---|
| Transcription (P-02) | Whisper **small**, via faster-whisper, int8 | Apache 2.0 (modèle), MIT (faster-whisper) | 244 M paramètres | Whisper medium, large-v2 | 3 à 6 fois plus gros, trop lents sur processeur |
| Sous-titres (P-04) | **M2M-100 418M**, CTranslate2 int8 | MIT | 491 Mo sur disque | NLLB-200 | licence CC-BY-NC, non commerciale |
| Titres et descriptions (P-12) | **Qwen2.5-1.5B-Instruct**, GGUF Q4_K_M, llama.cpp | Apache 2.0 | 1,54 milliard de paramètres, fichier de 1,12 Go | Qwen2.5-3B-Instruct | licence non commerciale |
| Recherche par le sens (P-06), changements de sujet (P-14) | **multilingual-e5-base** | MIT | vecteurs de 768 dimensions | multilingual-e5-large, BGE-M3 | taille, et vecteurs de 1024 dimensions |
| Changements de plan (P-03) | **PySceneDetect**, ContentDetector | BSD 3-Clause | — (pas un modèle d'IA) | — | — |

Ce qui **n'est pas de l'IA** et ne doit jamais être présenté comme tel : la **restauration**
(filtres FFmpeg `hqdn3d`, `eq`, `afftdn`, `loudnorm`), la **proposition de prix** (une
formule, P-05) et la **détection des plans** (différence de couleur entre images).

---

## 1. Transcription : Whisper small (faster-whisper, int8)

**Rôle.** Transformer la parole en texte avec ses timecodes. Tout le reste en dépend : les
sous-titres, le découpage, les titres et la recherche.

**Réglages dans le code.** `WhisperModel(…, device="cpu", compute_type="int8")`, filtre
de détection de la voix activé (`vad_filter=True`), modèle choisi par `WHISPER_MODELE=small`.

### Performances publiées

Article Whisper (Radford et al., 2022), WER en %, plus bas = mieux :

| Modèle | Paramètres | LibriSpeech test-clean (anglais) | FLEURS français | FLEURS arabe | Common Voice 9 français | Common Voice 9 arabe |
|---|---|---|---|---|---|---|
| **small** | **244 M** | **3,4** | **15,0** | **30,6** | **22,7** | **66,4** |
| medium | 769 M | — | 8,7 | 20,4 | 16,0 | 60,3 |
| large-v2 | 1 550 M | — | 8,3 | 16,0 | 13,9 | 53,8 |

*Sources : tableau 1 (paramètres), tableau 8 (LibriSpeech, décodage glouton), tableau 11
(Common Voice 9), tableau 13 (FLEURS).*

Vitesse sur processeur, d'après le README de faster-whisper : 13 minutes d'audio, modèle
small, Intel Core i7-12700K, 8 fils d'exécution, recherche en faisceau de 5 :

| Mise en œuvre | Précision | Durée | Mémoire |
|---|---|---|---|
| openai/whisper | fp32 | 6 min 58 s | 2 335 Mo |
| faster-whisper | fp32 | 2 min 37 s | 2 257 Mo |
| **faster-whisper** | **int8** | **1 min 42 s** | **1 477 Mo** |

### Pourquoi ce choix

- **Le compromis sur processeur.** Le modèle medium réduit nettement l'erreur (en français,
  le WER sur FLEURS passe de 15,0 à 8,7), mais il est **3 fois plus gros** (769 M contre
  244 M paramètres) ; large-v2 l'est 6 fois. Une archive d'une heure prendrait alors
  plusieurs fois plus longtemps à transcrire.
- **faster-whisper en int8** : environ **4 fois plus rapide** qu'openai/whisper sur le même
  modèle (1 min 42 s contre 6 min 58 s), avec **un tiers de mémoire en moins**.
- **Rien n'est publié sans relecture (règle 6).** Une transcription imparfaite est corrigée
  par l'archiveur avant publication : la vitesse compte plus qu'un petit gain de précision.

### Limites à connaître

- **La derja n'est dans aucun de ces tests.** L'arabe de FLEURS et de Common Voice est surtout
  de l'arabe standard. Sur la derja, l'erreur sera plus élevée : il faut la mesurer (M-01).
- **Common Voice 9 en arabe : 66,4 % d'erreur** pour small. Sur des enregistrements
  amateurs en arabe, il faut s'attendre à beaucoup de corrections.

### Nos mesures

- **WER sur la derja (M-01)** : **82,8 % pour Whisper small**, contre
  **27,1 % pour LinTO** tunisien (Apache-2.0, licence vérifiée le 22 novembre 2026 : usage
  commercial permis), sur 10 minutes de TunSwitch. LinTO y est avantagé par son
  entraînement. C'est un modèle Kaldi lu avec Vosk, intégré pour la derja seulement
  derrière `LINTO_DERJA` ([`derja-linto.md`](derja-linto.md)).
- **Temps pour une heure d'audio (M-03)** : préparation complète en 17 à 44 minutes,
  transcription comprise (extrapolé de deux archives).

---

## 2. Sous-titres : M2M-100 418M (CTranslate2, int8)

**Rôle.** Traduire la transcription dans les langues de sous-titres choisies au dépôt.

**Réglages dans le code.** `ctranslate2.Translator(…, device="cpu", compute_type="int8")`,
`beam_size=4`, `no_repeat_ngram_size=3`, `max_decoding_length=200`, révision du modèle figée (`TRADUCTION_REVISION`).

### Faits publiés

- **100 langues et 9 900 sens de traduction**, dont l'arabe (ar), le français (fr), l'anglais
  (en), le **wolof (wo)**, le **créole haïtien (ht)** et le **lingala (ln)** (fiche du modèle).
- **Licence MIT.**
- Version utilisée : conversion CTranslate2 int8 (dépôt `jncraton/m2m100_418M-ct2-int8`),
  **491 Mo** pour le fichier du modèle.
- L'article de M2M-100 (Fan et al., 2020) annonce un gain de **plus de 10 points BLEU** en
  traduction directe entre langues autres que l'anglais. Nous n'avons trouvé **aucun score
  publié pour la taille 418M** en particulier : on n'en cite donc aucun.

### Pourquoi ce choix

- **NLLB-200**, le successeur de M2M-100 chez Meta, couvre plus de langues (196), mais sa
  licence est **CC-BY-NC 4.0, non commerciale**, et sa fiche précise qu'il « n'est pas
  publié pour un déploiement en production ». Il est donc **exclu**, puisque Eterna vend des
  licences.
- **M2M-100 418M** est le plus petit modèle de la famille, sous licence libre, et couvre les
  langues de nos archives, y compris le wolof, le créole haïtien et le lingala.
- **L'amazigh n'est pas couvert** : le worker le signale au lieu d'inventer une traduction
  (`LangueNonPriseEnCharge`).

### Limites

- La qualité de traduction en wolof, en créole haïtien et en lingala est la moins sûre :
  peu de données d'entraînement pour ces langues.
- Chaque sous-titre est marqué « généré par l'IA » et relu par l'archiveur avant publication.

### Nos mesures

**Qualité de traduction (M-04)**, chrF vers le français sur FLORES-200 : derja **45,4**,
arabe standard 53,5, anglais 63,6 ([détail](mesures/sous-titres-et-titres.md)). La derja
reste le point faible : ses sous-titres sont à relire avant publication.

**Essayés le 23 novembre, puis écartés, sur la derja de FLORES :**

| Option | chrF derja | Pourquoi écartée |
|---|---|---|
| M2M-100 **1.2B** (MIT, 1,26 Go) | 44,0 | Moins bon que le 418M ici, et environ 3 fois plus lent |
| Qwen2.5-1.5B, déjà installé, comme traducteur (100 phrases) | 32,4 (contre 45,0 pour M2M-100 sur les mêmes) | Invente des détails, 3 s par phrase |
| NLLB-200 | non mesuré | Licence non commerciale |

**Gardé :** M2M-100 418M, avec un décodage revu (faisceau de 4, jamais trois mots répétés,
sortie bornée) : derja 44,6 → 45,4, et plus aucune phrase qui boucle. La derja est traduite
vers le français, puis le français vers les autres langues.

---

## 3. Titres et descriptions : Qwen2.5-1.5B-Instruct (GGUF Q4_K_M, llama.cpp)

**Rôle.** Proposer pour chaque séquence un titre, une description et des mots-clés, à
partir de sa transcription. L'archiveur les corrige en C6.

**Réglages dans le code.** Servi par llama.cpp (service `llm`), sur processeur ;
`temperature` 0,2 et 300 jetons au plus par réponse. Une séquence sans parole reçoit un titre
**tiré de l'archive** (titre, lieu, année), jamais inventé (règle 7).

### Performances publiées

Article de blog Qwen2.5 (septembre 2024), modèles « instruct », sur 100 :

| Benchmark | **1.5B-Instruct** | 3B-Instruct |
|---|---|---|
| MMLU-redux (connaissances générales) | **50,7** | 64,4 |
| MMLU-Pro | **32,4** | 43,7 |
| IFEval, strict-prompt (respect des consignes) | **42,5** | 58,2 |
| GSM8K (raisonnement mathématique) | **73,2** | 86,7 |
| HumanEval (code) | **61,6** | 74,4 |

Langues, mesurées sur les modèles **de base** (pas « instruct »), même source :

| Benchmark | 1.5B | 3B |
|---|---|---|
| Multi-Exam | 47,9 | 54,6 |
| Multi-Understanding | 65,1 | 76,6 |
| Multi-Translation | 25,0 | 29,3 |

Faits : **1,54 milliard** de paramètres, contexte de 32 768 jetons, **plus de 29 langues
dont le français et l'arabe**, **licence Apache 2.0**, fichier Q4_K_M de **1,12 Go**.

### Pourquoi ce choix

- **Qwen2.5-3B est meilleur sur tous les tests**, mais sa licence (Qwen Research License)
  autorise l'usage « **FOR NON-COMMERCIAL PURPOSES ONLY** ». Il est **exclu**.
- **Les modèles de 7 milliards de paramètres et plus** sont sous Apache 2.0, mais trop lents
  sur processeur pour proposer un titre par séquence pendant la préparation.
- **La tâche est courte et guidée :** quelques phrases à résumer, au format JSON. Le respect
  des consignes (IFEval 42,5) est la vraie faiblesse. C'est pour ça que la sortie est vérifiée
  par le code, et que l'archiveur valide tout.

### Limites

- Les tests publiés sont surtout en anglais : il n'y a pas de chiffre « instruct » en
  français ni en arabe pour cette taille.
- Le modèle peut se tromper ou manquer de contexte. C'est écrit à l'écran en C6.

### Nos mesures

**Qualité des titres** : non mesurée. On pourrait compter la part des titres proposés que
l'archiveur garde sans les modifier en C6.

---

## 4. Recherche par le sens et changements de sujet : multilingual-e5-base

**Rôle.**
- Transformer chaque phrase indexée (la parole d'origine **et** son sous-titre français) et
  chaque recherche en un vecteur de 768 dimensions, puis classer les séquences par
  proximité de sens (pgvector, distance cosinus).
- Repérer les changements de sujet pour le découpage (P-14).

**Réglages dans le code.** Préfixes `passage: ` et `query: `, obligatoires selon la fiche
(sans eux, la qualité baisse) ; vecteurs normalisés ; modèle lu sans réseau.

### Performances publiées

**Mr. TyDi**, recherche multilingue, **MRR@10** sur 100, plus haut = mieux (fiche du modèle) :

| Méthode | Moyenne (11 langues) | Arabe | Anglais |
|---|---|---|---|
| BM25 (recherche par mots) | 33,3 | 36,7 | 15,1 |
| mDPR | 16,7 | 26,0 | 16,2 |
| multilingual-e5-small | 64,4 | 71,5 | 54,5 |
| **multilingual-e5-base** | **65,9** | **72,3** | **58,5** |
| multilingual-e5-large | 70,5 | 77,5 | 60,8 |

**MIRACL**, 16 langues, **nDCG@10** sur 100, plus haut = mieux (rapport technique, tableau 4) :

| Méthode | nDCG@10 | Rappel@100 |
|---|---|---|
| BM25 | 39,3 | 78,7 |
| multilingual-e5-small | 60,8 | 92,4 |
| **multilingual-e5-base** | **62,3** | **93,1** |
| multilingual-e5-large | 66,5 | 94,3 |

### Pourquoi ce choix

- **Environ deux fois mieux qu'une recherche par mots** (BM25) : en arabe sur Mr. TyDi,
  72,3 contre 36,7. C'est ce qui permet de chercher « un mariage » et de trouver une scène
  où le mot n'est jamais prononcé.
- **multilingual-e5-large fait un peu mieux** (+4,6 points en moyenne sur Mr. TyDi), mais
  c'est un modèle plus lourd. Il tourne à **chaque recherche**, dans l'API, et sur **chaque
  phrase** au dépôt : la vitesse sur processeur l'emporte.
- **BGE-M3** (MIT) produit des vecteurs de **1024 dimensions**, avec un contexte de 8 192
  jetons. Notre base est conçue en `vector(768)`, et nos phrases sont courtes. Ses scores
  publiés ne sont que des images : nous ne les avons pas recopiés.
- **Un seul modèle pour deux usages** (recherche et changements de sujet) : un seul
  téléchargement, et les mêmes vecteurs pour tout.

### Limites

- Les textes sont coupés à **512 jetons** : sans conséquence, puisqu'on indexe phrase par
  phrase.
- Ni la derja ni le wolof ne figurent dans ces tests. C'est pour ça qu'on indexe aussi le
  **sous-titre français** de chaque phrase.

### Nos mesures

**Bonne séquence dans le top 3, sur 20 requêtes (M-02)** : 12 sur 20, sur un corpus étroit
et avec des requêtes écrites par une IA (voir [`mesures.md`](mesures.md)).

---

## 5. Détection des plans : PySceneDetect (ContentDetector)

**Ce n'est pas un modèle d'IA.** PySceneDetect compare des images successives : il calcule
une différence de teinte, de saturation et de luminosité (espace HSV), puis la compare à un
seuil, **27,0** par défaut (documentation 0.7.3). Licence **BSD 3-Clause**.

**Pourquoi.** C'est un outil simple, rapide, explicable (« changement de plan à 01:42 »)
et sans entraînement. Le découpage le combine avec les pauses de la transcription et les
changements de sujet (E5). Voir `worker/pipelines/decoupage.py`.

**Limite.** Il repère les **coupes franches** ; les fondus et les plans-séquences donnent
moins de coupes. C'est pour ça que le découpage utilise aussi les pauses et le sens.

---

## Questions probables du jury

- **« Pourquoi pas GPT ou un service en ligne ? »** Règle 5 : les archives sont privées,
  et certaines montrent des personnes filmées. Tout tourne en local.
- **« Vos modèles sont-ils les meilleurs ? »** Non : ce sont les meilleurs **utilisables
  légalement dans un produit payant, sur processeur**. Les meilleurs ont été écartés pour
  leur licence (NLLB-200, Qwen2.5-3B) ou pour leur poids (Whisper large, e5-large).
- **« Quelle est la précision sur la derja ? »** Whisper small y fait 82,8 %
  d'erreur par mot (M-01, jeu public annoté). Nous l'avons remplacé, pour la derja, par
  LinTO, adapté au tunisien : 27,1 % sur le même test, qui lui est favorable. La relecture
  reste obligatoire.

## Sources

1. Radford et al., *Robust Speech Recognition via Large-Scale Weak Supervision*, 2022 —
   <https://arxiv.org/html/2212.04356v1> (tableaux 1, 8, 11, 13).
2. faster-whisper, README, section « Small model on CPU » —
   <https://github.com/SYSTRAN/faster-whisper>.
3. Fiche du modèle Whisper small — <https://huggingface.co/openai/whisper-small>.
4. Fiche du modèle M2M-100 418M — <https://huggingface.co/facebook/m2m100_418M> ;
   conversion CTranslate2 — <https://huggingface.co/jncraton/m2m100_418M-ct2-int8>.
5. Fan et al., *Beyond English-Centric Multilingual Machine Translation*, 2020 —
   <https://arxiv.org/abs/2010.11125>.
6. Fiche de NLLB-200 (licence) — <https://huggingface.co/facebook/nllb-200-distilled-600M>.
7. Qwen2.5, blog et tableaux de résultats — <https://qwenlm.github.io/blog/qwen2.5-llm/> ;
   fiches <https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct>,
   <https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF> ;
   licence du 3B — <https://huggingface.co/Qwen/Qwen2.5-3B-Instruct/blob/main/LICENSE>.
8. Fiche de multilingual-e5-base (Mr. TyDi) — <https://huggingface.co/intfloat/multilingual-e5-base>.
9. Wang et al., *Multilingual E5 Text Embeddings: A Technical Report*, 2024 —
   <https://arxiv.org/html/2402.05672v1> (tableau 4, MIRACL).
10. Fiche de BGE-M3 — <https://huggingface.co/BAAI/bge-m3>.
11. PySceneDetect, documentation des détecteurs (0.7.3) —
    <https://www.scenedetect.com/docs/latest/api/detectors.html> ; licence —
    <https://github.com/Breakthrough/PySceneDetect/blob/main/LICENSE>.
12. LinTO, reconnaissance du dialecte tunisien, 2025 — <https://arxiv.org/pdf/2504.02604>.
