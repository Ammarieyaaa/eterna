/**
 * Mentions de transparence : ce qui est fait par l'IA, ou automatiquement sans IA, est dit
 * comme tel, avec ses limites (règles 2, 5 et 6). Mêmes mots sur tous les écrans.
 *
 * Exactitude avant tout : la restauration (filtres FFmpeg), le découpage (détection des
 * changements de plan) et la proposition de prix (formule) ne sont pas de l'IA. On les
 * présente comme « automatiques », jamais comme de l'IA.
 */
export const MENTIONS = {
  /** Sous-titres traduits par le modèle local (M2M-100). */
  sousTitres: "Les sous-titres sont générés par l'IA : elle peut se tromper.",
  /** Transcription de la parole (faster-whisper). */
  transcription: "La transcription est faite par l'IA : elle peut se tromper.",
  /** Version restaurée : filtres de nettoyage, aucun modèle génératif. */
  restauration:
    "Restauration automatique, sans IA générative : l'image et le son sont seulement nettoyés, rien n'est généré ni ajouté. L'original reste intact.",
  /** Recherche par le sens (embeddings multilingues). */
  recherche: "Résultats trouvés par l'IA d'après le sens de votre phrase : certains peuvent être à côté.",
  /** Séquences proches (mêmes embeddings). */
  similaires: "Séquences rapprochées par l'IA d'après ce qui y est dit : le lien peut être approximatif.",
  /** Titres et descriptions proposés par le modèle local (C6). */
  titres: "Titres et descriptions proposés par l'IA : elle peut se tromper ou manquer de contexte. Corrigez-les librement.",
  /** Découpage par PySceneDetect (C5). */
  decoupage: "Découpage automatique d'après les changements de plan, sans IA : une coupe peut tomber au mauvais endroit.",
  /** Proposition de prix (P-05, formule). */
  prix: "Prix proposé par une formule (durée, époque, séquences proches), pas par une IA : c'est vous qui décidez.",
  /** Règle 5, au dépôt. */
  traitementLocal:
    "Tout est traité sur les serveurs d'Eterna : votre archive n'est envoyée à aucun service d'IA extérieur, et ne sert à entraîner aucun modèle.",
} as const;
