/**
 * Types et utilitaires pour la page Revenus de l'archiveur (C12).
 * Règle 11 : commission transparente, 70 % pour l'archiveur et 30 % pour Eterna.
 */

import { useTranslations } from "next-intl";
import { useFormats } from "./formats";

export type LigneRevenu = {
  id: string;
  date: string;
  sequence_id: string;
  sequence_titre: string;
  vignette_url: string | null;
  usage: "documentaire" | "reseaux" | "education";
  prix_millimes: number;
  part_archiveur_millimes: number;
  part_eterna_millimes: number;
};

export type RevenusArchiveur = {
  ce_mois_ci_millimes: number;
  licences_vendues_mois: number;
  prochain_virement_date: string;
  prochain_virement_texte: string;
  part_archiveur_pourcent: number;
  lignes: LigneRevenu[];
};

/**
 * Textes du relevé de revenus (C12) dans la langue active : montants, dates, usages et
 * export CSV (en-têtes traduits ; le séparateur « ; » et le BOM UTF-8 conviennent à Excel).
 */
export function useTextesRevenus() {
  const t = useTranslations("revenus_releve");
  const f = useFormats();

  /** 90000 → « 90 DT » ; 0 → « Gratuit » (sauf pour les parts). */
  function montant(millimes: number, avecGratuit = true): string {
    if (avecGratuit && millimes === 0) return t("gratuit");
    return f.prix(millimes);
  }
  /** « 18 nov. » */
  function dateCourte(iso: string): string {
    return f.date(iso, { day: "numeric", month: "short", timeZone: "UTC" });
  }
  function usage(valeur: string): string {
    return t.has(`usages.${valeur}` as never) ? t(`usages.${valeur}` as never) : valeur;
  }

  return {
    montant,
    dateCourte,
    usage,
    /** Date du prochain virement : « 1er décembre » (« 1 December », « 1 ديسمبر »). */
    prochainVirement(iso: string): string {
      const jour = f.date(iso, { day: "numeric", month: "long", timeZone: "UTC" });
      return f.locale === "fr" ? jour.replace(/^1 /, "1er ") : jour;
    },
    csv(lignes: LigneRevenu[]): string {
      const entetes = [t("csv.date"), t("csv.sequence"), t("csv.usage"), t("csv.prix"), t("csv.votre_part"), t("csv.part_eterna")];
      const lignesCsv = lignes.map((l) =>
        [
          dateCourte(l.date),
          `"${l.sequence_titre.replace(/"/g, '""')}"`,
          usage(l.usage),
          montant(l.prix_millimes),
          montant(l.part_archiveur_millimes, false),
          montant(l.part_eterna_millimes, false),
        ].join(";"),
      );
      return "\uFEFF" + [entetes.join(";"), ...lignesCsv].join("\r\n");
    },
  };
}
