/**
 * Recherche et fiche séquence (B2, B3) : types renvoyés par l'API et listes des filtres.
 * Prix, durées, noms de langue et lignes de description : `lib/formats.ts` (selon la langue).
 * Les montants arrivent en millimes (40 DT = 40000) ; les durées en secondes.
 */

export type ResultatRecherche = {
  id: string;
  titre: string | null;
  lieu: string | null;
  annee: number | null;
  langue: string | null;
  duree_s: number;
  phrase: string | null;
  mots_communs: string[];
  prix_des: number | null;
  gratuit_education: boolean;
  accord_personnes: boolean;
  personnes_filmees: number;
  vignette: string | null;
};

export type PageResultats = {
  resultats: ResultatRecherche[];
  total: number;
  page: number;
  par_page: number;
};

export type LigneTranscription = {
  debut_s: number;
  fin_s: number;
  texte: string;
  langue: string | null;
};

export type FicheSequence = {
  id: string;
  titre: string;
  description: string | null;
  lieu: string | null;
  annee: number | null;
  langues: string[];
  duree_s: number;
  archiveur: string;
  accord_personnes: boolean;
  personnes_filmees: number;
  prix_des: number | null;
  gratuit_education: boolean;
  part_archiveur_pourcent: number;
  transcription: {
    relue: boolean;
    verifiee_par: string | null;
    produite_par_ia: boolean;
    lignes: LigneTranscription[];
  };
  droits: { peut: string[]; ne_peut_pas: string[] };
  apercu: string | null;
  /** Image de la séquence (lien signé court). */
  vignette?: string | null;
  langues_sous_titres: string[];
  similaires: ResultatRecherche[];
};

/**
 * Filtres de B2 et « Explorer les archives » de B1. Les valeurs sont celles de l'API ;
 * les libellés sont traduits (espace « listes » des traductions, sous la même clé).
 */
export const USAGES = ["documentaire", "education", "reseaux"] as const;

/** Région : la valeur envoyée à l'API (en français) et la clé de son libellé. */
export const REGIONS = [
  { valeur: "Afrique de l'Ouest", cle: "afrique_ouest" },
  { valeur: "Maghreb", cle: "maghreb" },
  { valeur: "Amérique du Nord", cle: "amerique_nord" },
  { valeur: "Caraïbes", cle: "caraibes" },
  { valeur: "Proche-Orient", cle: "proche_orient" },
  { valeur: "Afrique centrale", cle: "afrique_centrale" },
] as const;
export type CleRegion = (typeof REGIONS)[number]["cle"];

export const LANGUES_FILTRE = ["derja", "wo", "ht", "ber", "ln", "apc"] as const;

/** Exemples de recherche (B2), traduits : la recherche par le sens comprend chaque langue. */
export const EXEMPLES_RECHERCHE = ["dakar", "montreal", "kabyle"] as const;

/** Phrases d'exemple de la barre de l'accueil (B1), dans l'ordre de la maquette. */
export const EXEMPLES_ACCUEIL = ["dakar", "montreal", "haiti", "kabyle"] as const;

/** « Explorer les archives » de l'accueil (B1), par langue : code envoyé à l'API. */
export const LANGUES_EXPLORER = ["wo", "derja", "ht", "ber", "ln", "apc", "fr"] as const;

/** « Explorer les archives » de l'accueil (B1), par thème : recherche par le sens. */
export const THEMES = ["fetes", "musique", "marches", "radio_television", "vie_quotidienne"] as const;
export type CleTheme = (typeof THEMES)[number];

/** 34 s → « 0:34 » (lecteur, transcription). */
export function formaterTimecode(secondes: number): string {
  const total = Math.max(0, Math.floor(secondes));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Découpe une phrase en morceaux, en marquant ceux à mettre en gras. */
export function decouperPhrase(
  phrase: string,
  mots: string[],
): Array<{ texte: string; gras: boolean }> {
  if (!mots.length) return [{ texte: phrase, gras: false }];
  const cles = new Set(mots.map((m) => m.toLocaleLowerCase("fr")));
  const morceaux: Array<{ texte: string; gras: boolean }> = [];
  for (const partie of phrase.split(/([\p{L}\p{N}_]+)/u)) {
    if (!partie) continue;
    const gras = cles.has(partie.toLocaleLowerCase("fr"));
    const dernier = morceaux.at(-1);
    if (dernier && dernier.gras === gras) dernier.texte += partie;
    else morceaux.push({ texte: partie, gras });
  }
  return morceaux;
}

/*
 * Espace de l'équipe (admin) : il reste en français pour l'instant (sa traduction est
 * prête à part, à reprendre). Ces deux aides ne servent qu'à lui ; le reste du site passe
 * par `useFormats()` (lib/formats.ts).
 */
const NOMS_LANGUES_FR: Record<string, string> = {
  derja: "derja",
  aeb: "derja",
  fr: "français",
  ar: "arabe",
  wo: "wolof",
  ht: "créole haïtien",
  ber: "amazigh",
  kab: "kabyle",
  ln: "lingala",
  apc: "arabe libanais",
  en: "anglais",
  es: "espagnol",
};

/** Code de langue → nom en français (espace de l'équipe). */
export function nomLangue(code: string | null | undefined): string | null {
  if (!code) return null;
  return NOMS_LANGUES_FR[code.toLowerCase()] ?? code;
}

/** 40000 millimes → « 40 DT » ; 42500 → « 42,500 DT » (espace de l'équipe). */
export function formaterPrix(millimes: number): string {
  const dinars = millimes / 1000;
  const texte = Number.isInteger(dinars) ? String(dinars) : dinars.toFixed(3).replace(".", ",");
  return `${texte} DT`;
}
