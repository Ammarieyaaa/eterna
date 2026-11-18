/**
 * Licences (B4, B6) : types de l'API et formats d'affichage.
 * Règle 11 : le partage 70 % / 30 % est calculé par l'API, jamais dans le navigateur.
 */

export type Usage = "documentaire" | "education" | "reseaux";

export type Devis = {
  sequence_id: string;
  usage: Usage;
  territoire: string;
  debut: string;
  fin: string | null;
  prix_millimes: number;
  part_archiveur_millimes: number;
  part_eterna_millimes: number;
  comprend: string;
  paiement_simule: boolean;
};

export type Licence = {
  id: string;
  numero: string;
  sequence_id: string;
  usage: Usage;
  statut: string;
  prix_millimes: number;
  part_archiveur_millimes: number;
  part_eterna_millimes: number;
  territoire: string;
  debut: string;
  fin: string | null;
  cree_le: string;
  sequence_titre?: string | null;
  facture_numero?: string | null;
  archiveur?: string | null;
};

export type DemandeEducation = {
  id: string;
  sequence_id: string;
  etablissement: string;
  statut_personne: string;
  projet: string;
  decision: "en_attente" | "acceptee" | "refusee" | string;
  cree_le: string;
  motif_refus?: string | null;
  sequence_titre?: string | null;
};

export type Facture = {
  numero: string;
  licence_id: string;
  sequence_titre: string | null;
  montant_millimes: number;
  emise_le: string;
};

/** « 18 nov. 2026 ». */
export function dateCourte(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

export const LIBELLES_USAGE: Record<string, string> = {
  documentaire: "Documentaire",
  reseaux: "Réseaux sociaux",
  education: "Éducation",
};

/** Les trois usages de la maquette B4, dans l'ordre. */
export const USAGES_LICENCE: Array<{ usage: Usage; libelle: string; aide: string; avantages: string[] }> = [
  {
    usage: "documentaire",
    libelle: "Documentaire",
    aide: "En salle, à la télévision ou en ligne",
    avantages: ["Diffusion en salle, à la télévision et en ligne"],
  },
  {
    usage: "education",
    libelle: "Éducation et recherche",
    aide: "En classe, en conférence ou pour une recherche",
    avantages: ["Utilisation en classe, en conférence ou pour une recherche", "Sur justificatif, vérifié par l'équipe"],
  },
  {
    usage: "reseaux",
    libelle: "Réseaux sociaux",
    aide: "Une publication sur vos réseaux",
    avantages: ["Une publication sur vos réseaux sociaux"],
  },
];

/** Ce que comprend toute licence (B4), en plus de la ligne propre à l'usage et de la durée. */
export const AVANTAGES_COMMUNS = ["La vidéo en haute qualité et ses sous-titres", "Une attestation à présenter aux diffuseurs"];

/** Durée lisible entre deux dates ISO : « 2 ans », « 1 an » ; null si pas de fin. */
export function dureeLicence(debut: string, fin: string | null): string | null {
  if (!fin) return null;
  const jours = (new Date(fin).getTime() - new Date(debut).getTime()) / 86_400_000;
  const ans = Math.round(jours / 365);
  if (ans >= 1) return `${ans} an${ans > 1 ? "s" : ""}`;
  const mois = Math.max(1, Math.round(jours / 30));
  return `${mois} mois`;
}

/** « 18 novembre 2028 ». */
export function dateLongue(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

/** « monde entier » → « Monde entier ». */
export function majuscule(texte: string): string {
  return texte ? texte[0]!.toLocaleUpperCase("fr") + texte.slice(1) : texte;
}

/** Usage → complément de la phrase de B6 (« dans un documentaire »). */
export const USAGE_PHRASE: Record<Usage, string> = {
  documentaire: "dans un documentaire",
  reseaux: "sur vos réseaux sociaux",
  education: "en classe ou pour une recherche",
};

export type DecisionEducation = "en_attente" | "acceptee" | "refusee";

export type DemandeEducation = {
  id: string;
  sequence_id: string;
  etablissement: string;
  statut_personne: string;
  projet: string;
  decision: DecisionEducation;
  cree_le: string;
  sequence_titre?: string | null;
  nom_justificatif?: string | null;
  motif_refus?: string | null;
  decide_le?: string | null;
  licence_id?: string | null;
};

/** Formate une date ISO en « Le 17 novembre 2026 à 23 h 05 ». */
export function formaterDateHeure(iso: string): string {
  const d = new Date(iso);
  const dateStr = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
  const heures = String(d.getUTCHours()).padStart(2, "0");
  const minutes = String(d.getUTCMinutes()).padStart(2, "0");
  return `Le ${dateStr} à ${heures} h ${minutes}`;
}

