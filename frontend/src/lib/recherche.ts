/**
 * Recherche et fiche séquence (B2, B3) : types renvoyés par l'API et formats français.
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

/** Filtres de B2 : une valeur par groupe, comme l'API. */
export const USAGES = [
  { valeur: "documentaire", libelle: "Documentaire" },
  { valeur: "education", libelle: "Éducation et recherche" },
  { valeur: "reseaux", libelle: "Réseaux sociaux" },
] as const;

export const REGIONS = [
  "Afrique de l'Ouest",
  "Maghreb",
  "Amérique du Nord",
  "Caraïbes",
  "Proche-Orient",
  "Afrique centrale",
] as const;

/** Codes de langue en base → nom affiché. Un code inconnu est affiché tel quel. */
export const LANGUES: Record<string, string> = {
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

export const LANGUES_FILTRE = ["derja", "wo", "ht", "ber", "ln", "apc"] as const;

export const EXEMPLES_RECHERCHE = [
  "un marché à Dakar en 1974",
  "la neige à Montréal",
  "des chants kabyles",
] as const;

/** Phrases d'exemple de la barre de l'accueil (B1), dans l'ordre de la maquette. */
export const EXEMPLES_ACCUEIL = [
  "un marché à Dakar en 1974",
  "la neige à Montréal",
  "un carnaval en Haïti",
  "des chants kabyles",
] as const;

/** « Explorer les archives » de l'accueil (B1), par langue : code envoyé à l'API et nom affiché. */
export const LANGUES_EXPLORER = [
  { code: "wo", libelle: "wolof" },
  { code: "derja", libelle: "derja" },
  { code: "ht", libelle: "créole haïtien" },
  { code: "ber", libelle: "amazigh" },
  { code: "ln", libelle: "lingala" },
  { code: "apc", libelle: "arabe libanais" },
  { code: "fr", libelle: "français" },
] as const;

/** « Explorer les archives » de l'accueil (B1), par thème : envoyé comme recherche par le sens. */
export const THEMES = [
  "Fêtes et mariages",
  "Musique",
  "Marchés et métiers",
  "Radio et télévision",
  "Vie quotidienne",
] as const;

export function nomLangue(code: string | null | undefined): string | null {
  if (!code) return null;
  return LANGUES[code.toLowerCase()] ?? code;
}

/** 222 s → « 3 min 42 » ; 38 s → « 38 s ». */
export function formaterDuree(secondes: number): string {
  const total = Math.max(0, Math.round(secondes));
  const minutes = Math.floor(total / 60);
  const reste = total % 60;
  if (minutes === 0) return `${reste} s`;
  return `${minutes} min ${String(reste).padStart(2, "0")}`;
}

/** 34 s → « 0:34 » (lecteur, transcription). */
export function formaterTimecode(secondes: number): string {
  const total = Math.max(0, Math.floor(secondes));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** 40000 millimes → « 40 DT » ; 42500 → « 42,500 DT ». */
export function formaterPrix(millimes: number): string {
  const dinars = millimes / 1000;
  const texte = Number.isInteger(dinars)
    ? String(dinars)
    : dinars.toFixed(3).replace(".", ",");
  return `${texte} DT`;
}

/** « Jacmel, Haïti, 1985, en créole, 3 min 42 » (les parties absentes sont omises). */
export function ligneMeta(r: {
  lieu: string | null;
  annee: number | null;
  langue?: string | null;
  duree_s: number;
}): string {
  const langue = nomLangue(r.langue);
  return [r.lieu, r.annee, langue ? `en ${langue}` : null, formaterDuree(r.duree_s)]
    .filter((x) => x !== null && x !== undefined && x !== "")
    .join(", ");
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
