/**
 * Formats selon la langue de l'interface (PX-02b) : prix, durées, noms de langue, lignes
 * de description, dates et nombres. Les textes viennent de l'espace « formats » des
 * traductions ; les nombres et les dates, d'Intl avec la locale de `LOCALE_INTL`.
 *
 * Dans un composant : `const f = useFormats();` puis `f.prix(40000)`.
 * Dans un composant serveur asynchrone : `creerFormats(locale, await getTranslations("formats"))`.
 */

import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { LOCALE_INTL, normaliserLocale, type Locale } from "./i18n";

type TraducteurFormats = ReturnType<typeof useTranslations<"formats">>;
type Partie = string | number | null | undefined | false;

/** Codes de langue en base qui désignent la même langue qu'un autre code. */
const ALIAS_LANGUES: Record<string, string> = { aeb: "derja" };

export function creerFormats(locale: Locale, t: TraducteurFormats) {
  const intl = LOCALE_INTL[locale];

  function nombre(n: number, options?: Intl.NumberFormatOptions): string {
    return new Intl.NumberFormat(intl, options).format(n);
  }

  /** Les parties présentes, séparées par la virgule de la langue (« ، » en arabe). */
  function liste(parties: Partie[]): string {
    return parties.filter((p) => p !== null && p !== undefined && p !== false && p !== "").join(t("separateur"));
  }

  function date(iso: string | Date, options: Intl.DateTimeFormatOptions): string {
    const valeur = typeof iso === "string" ? new Date(iso) : iso;
    const avecHeure = options.hour !== undefined || options.timeStyle !== undefined;
    return new Intl.DateTimeFormat(intl, avecHeure ? { hourCycle: "h23", ...options } : options).format(valeur);
  }

  /** Nom d'une langue d'archive (« derja », « wolof »…) ; un code inconnu est rendu tel quel. */
  function langue(code: string | null | undefined): string | null {
    if (!code) return null;
    const bas = code.toLowerCase();
    const cle = `langues.${ALIAS_LANGUES[bas] ?? bas}`;
    return t.has(cle as never) ? t(cle as never) : code;
  }

  /** 222 s → « 3 min 42 » ; 38 s → « 38 s ». */
  function duree(secondes: number): string {
    const total = Math.max(0, Math.round(secondes));
    const minutes = Math.floor(total / 60);
    const reste = total % 60;
    if (minutes === 0) return t("duree_secondes", { secondes: reste });
    if (reste === 0) return t("minutes_total", { minutes: nombre(minutes) });
    return t("duree_minutes", { minutes, secondes: String(reste).padStart(2, "0") });
  }

  return {
    locale,
    nombre,
    liste,
    date,
    langue,

    /** 40000 millimes → « 40 DT » ; 42500 → « 42,500 DT » (« 42,500 د.ت » en arabe). */
    prix(millimes: number): string {
      const dinars = millimes / 1000;
      const montant = Number.isInteger(dinars)
        ? nombre(dinars, { maximumFractionDigits: 0 })
        : nombre(dinars, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
      return t("prix", { montant });
    },

    duree,

    /** Volume d'archives : 1 800 s → « 30 min » ; 3 600 → « 1 h » ; 5 400 → « 1,5 h ». */
    heures(secondes: number): string {
      if (secondes < 3600) return t("minutes_total", { minutes: nombre(Math.round(secondes / 60)) });
      return t("heures_total", { heures: nombre(secondes / 3600, { maximumFractionDigits: 1 }) });
    },

    /** 4 320 s → « 1 h 12 min » ; 95 s → « 1 min 35 » ; 38 s → « 38 s ». */
    dureeLongue(secondes: number): string {
      const total = Math.max(0, Math.round(secondes));
      const heures = Math.floor(total / 3600);
      if (heures === 0) return duree(total);
      return t("duree_heures", { heures, minutes: String(Math.floor((total % 3600) / 60)).padStart(2, "0") });
    },

    /** « Jacmel, Haïti, 1985, en créole haïtien, 3 min 42 » (les parties absentes sont omises). */
    meta(r: { lieu: string | null; annee: number | null; langue?: string | null; duree_s: number }): string {
      const nom = langue(r.langue);
      return liste([r.lieu, r.annee, nom && t("en_langue", { langue: nom }), duree(r.duree_s)]);
    },

    /** « 12 nov. 2026 » */
    dateCourte(iso: string): string {
      return date(iso, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    },

    /** « 12 novembre 2026 » */
    dateLongue(iso: string): string {
      return date(iso, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    },

    /** « 12 nov. 2026, 14:05 » (heure locale du navigateur) */
    dateHeure(iso: string): string {
      return date(iso, { dateStyle: "medium", timeStyle: "short" });
    },
  };
}

export type Formats = ReturnType<typeof creerFormats>;

/** Les formats de la langue active (composants client et serveur synchrones). */
export function useFormats(): Formats {
  const locale = normaliserLocale(useLocale());
  const t = useTranslations("formats");
  // Même objet d'un rendu à l'autre : un effet peut en dépendre sans se relancer sans fin.
  return useMemo(() => creerFormats(locale, t), [locale, t]);
}
