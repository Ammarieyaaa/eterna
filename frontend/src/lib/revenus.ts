/**
 * Types et utilitaires pour la page Revenus de l'archiveur (C12).
 * Règle 11 : commission transparente, 80 % pour l'archiveur et 20 % pour Eterna.
 */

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

/** Convertit des millimes en dinars : 90000 -> "90 DT", ou "Gratuit" si 0. */
export function formaterMontantDT(millimes: number, avecGratuit = true): string {
  if (avecGratuit && millimes === 0) return "Gratuit";
  const dt = millimes / 1000;
  const texte =
    dt % 1 === 0
      ? dt.toLocaleString("fr-FR")
      : dt.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 3 });
  return `${texte} DT`;
}

/** Formate une date ISO en jour mois court : "2026-11-18T..." -> "18 nov." */
export function formaterDateCourte(iso: string): string {
  const d = new Date(iso);
  const jour = d.getUTCDate();
  const moisNoms = [
    "janv.",
    "févr.",
    "mars",
    "avr.",
    "mai",
    "juin",
    "juil.",
    "août",
    "sept.",
    "oct.",
    "nov.",
    "déc.",
  ];
  const mois = moisNoms[d.getUTCMonth()];
  return `${jour} ${mois}`;
}

/** Libellé lisible de l'usage pour le tableau C12. */
export const LIBELLES_USAGE: Record<string, string> = {
  documentaire: "Documentaire",
  reseaux: "Réseaux sociaux",
  education: "Éducation",
};

/** Génère un fichier CSV pour l'export du relevé avec BOM UTF-8 pour Excel. */
export function genererCsvRevenus(lignes: LigneRevenu[]): string {
  const entetes = ["Date", "Séquence", "Usage", "Prix (DT)", "Votre part (DT)", "Part Eterna (DT)"];
  const lignesCsv = lignes.map((l) =>
    [
      formaterDateCourte(l.date),
      `"${l.sequence_titre.replace(/"/g, '""')}"`,
      LIBELLES_USAGE[l.usage] ?? l.usage,
      formaterMontantDT(l.prix_millimes),
      formaterMontantDT(l.part_archiveur_millimes, false),
      formaterMontantDT(l.part_eterna_millimes, false),
    ].join(";"),
  );
  return "\uFEFF" + [entetes.join(";"), ...lignesCsv].join("\r\n");
}
