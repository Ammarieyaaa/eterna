/**
 * Configuration de l'internationalisation (PX-02).
 *
 * Langues disponibles :
 * - français (fr, défaut)
 * - arabe (ar, RTL)
 * - anglais (en)
 * - derja tunisienne (derja, RTL)
 * - créole haïtien (ht)
 * - wolof (wo)
 *
 * La langue est stockée dans le cookie « eterna-langue » et lue
 * côté serveur par le layout et côté client via useLocale.
 */

export const LOCALES = ["fr", "ar", "en", "derja", "ht", "wo"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_DEFAUT: Locale = "fr";

/** Sens de lecture droite-à-gauche — arabe et derja tunisienne. */
export const RTL_LOCALES: Set<Locale> = new Set(["ar", "derja"]);

export const NOM_COOKIE_LANGUE = "eterna-langue";

/** Retourne true si la locale est RTL. */
export function estRTL(locale: Locale): boolean {
  return RTL_LOCALES.has(locale);
}

/** Valide et retourne une locale ; retourne la locale par défaut si invalide. */
export function normaliserLocale(valeur: string | null | undefined): Locale {
  if (valeur && LOCALES.includes(valeur as Locale)) return valeur as Locale;
  return LOCALE_DEFAUT;
}
