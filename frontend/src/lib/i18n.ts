/**
 * Configuration de l'internationalisation (PX-02, PX-02b).
 *
 * Trois langues complètes : français (défaut, langue de travail du projet), arabe (de
 * droite à gauche) et anglais. La derja, le créole haïtien et le wolof attendent la
 * relecture de locuteurs : leurs fichiers sont dans `messages/a-relire/`, hors du site.
 *
 * La langue est gardée dans le cookie « eterna-langue », lue par le serveur
 * (`locale.server.ts`) et transmise aux composants par next-intl (`useLocale`).
 */

export const LOCALES = ["fr", "ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_DEFAUT: Locale = "fr";

/** Sens de lecture de droite à gauche : l'arabe. */
export const RTL_LOCALES: ReadonlySet<Locale> = new Set<Locale>(["ar"]);

export const NOM_COOKIE_LANGUE = "eterna-langue";

/** Le nom de chaque langue, écrit dans cette langue (sélecteur). */
export const NOMS_LANGUES: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
};

/**
 * Locale des formats de date et de nombre. L'arabe de Tunisie écrit les chiffres en
 * chiffres latins (0-9), comme les prix en dinars affichés partout ailleurs.
 */
export const LOCALE_INTL: Record<Locale, string> = {
  fr: "fr-FR",
  ar: "ar-TN",
  en: "en-GB",
};

/** Vrai si la langue s'écrit de droite à gauche. */
export function estRTL(locale: Locale): boolean {
  return RTL_LOCALES.has(locale);
}

/** Une langue connue, sinon le français (ancien cookie « derja », valeur inventée…). */
export function normaliserLocale(valeur: string | null | undefined): Locale {
  if (valeur && (LOCALES as readonly string[]).includes(valeur)) return valeur as Locale;
  return LOCALE_DEFAUT;
}
