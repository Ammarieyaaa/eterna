/**
 * Mentions de transparence : ce qui est fait par l'IA, ou automatiquement sans IA, est dit
 * comme tel, avec ses limites (règles 2, 5 et 6). Mêmes mots sur tous les écrans, dans la
 * langue de l'interface (espace « mentions » des traductions).
 *
 * Exactitude avant tout : la restauration (filtres FFmpeg) et la proposition de prix
 * (formule) ne sont pas de l'IA. Le découpage combine pauses, changements de plan et,
 * quand on parle, changements de sujet repérés par l'IA (P-14).
 *
 * - sousTitres : sous-titres traduits par le modèle local (M2M-100) ;
 * - transcription : transcription de la parole (faster-whisper, LinTO) ;
 * - restauration : filtres de nettoyage, aucun modèle génératif ;
 * - recherche, similaires : recherche par le sens (embeddings multilingues) ;
 * - titres : titres et descriptions proposés par le modèle local (C6) ;
 * - decoupage : pauses, plans et changements de sujet (C5, P-14) ;
 * - ficheCulturelle*, : glossaire local, aucun texte généré, validée par l'archiveur (P-15, PX-05) ;
 * - prix : formule, pas d'IA (P-05) ;
 * - traitementLocal : règle 5, au dépôt.
 */

import { useTranslations } from "next-intl";

const CLES = [
  "sousTitres",
  "transcription",
  "restauration",
  "recherche",
  "similaires",
  "titres",
  "decoupage",
  "ficheCulturelle",
  "ficheCulturelleDemande",
  "ficheCulturelleARelire",
  "prix",
  "traitementLocal",
] as const;
export type Mention = (typeof CLES)[number];

/** Les mentions de transparence dans la langue active : `const m = useMentions(); m.sousTitres`. */
export function useMentions(): Record<Mention, string> {
  const t = useTranslations("mentions");
  return Object.fromEntries(CLES.map((cle) => [cle, t(cle)])) as Record<Mention, string>;
}
