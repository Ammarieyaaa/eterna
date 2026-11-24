/**
 * Licences (B4, B6) : types de l'API et textes d'affichage (`useTextesLicence`).
 * Règle 11 : le partage 70 % / 30 % est calculé par l'API, jamais dans le navigateur.
 */

import { useTranslations } from "next-intl";
import { useFormats } from "./formats";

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
  /** Licence éducation expirée ou qui finit dans 30 jours : nouvelle demande possible. */
  renouvelable?: boolean;
  /** Image de la séquence (lien signé court). */
  vignette?: string | null;
};

export type Facture = {
  numero: string;
  licence_id: string;
  sequence_titre: string | null;
  montant_millimes: number;
  emise_le: string;
};

/** Les trois usages de la maquette B4, dans l'ordre. Leurs textes : `useTextesLicence()`. */
export const USAGES_LICENCE: readonly Usage[] = ["documentaire", "education", "reseaux"];

/** Un usage connu, sinon null (une valeur venue de l'adresse ou de l'API n'est jamais affichée telle quelle). */
export function usageConnu(valeur: string | null | undefined): Usage | null {
  return (USAGES_LICENCE as readonly string[]).includes(valeur ?? "") ? (valeur as Usage) : null;
}

/** Durée entre deux dates ISO, en années (arrondies) ou, sous un an, en mois ; null si pas de fin. */
export function dureeLicence(debut: string, fin: string | null): { ans: number } | { mois: number } | null {
  if (!fin) return null;
  const jours = (new Date(fin).getTime() - new Date(debut).getTime()) / 86_400_000;
  const ans = Math.round(jours / 365);
  if (ans >= 1) return { ans };
  return { mois: Math.max(1, Math.round(jours / 30)) };
}

/** « monde entier » → « Monde entier ». */
export function majuscule(texte: string): string {
  return texte ? texte[0]!.toLocaleUpperCase() + texte.slice(1) : texte;
}

/**
 * Textes des licences dans la langue active (espace « licences » des traductions) :
 * libellé, aide et avantages de chaque usage (B4), durée, phrase de B6, date et heure.
 */
export function useTextesLicence() {
  const t = useTranslations("licences");
  const f = useFormats();
  return {
    libelle: (u: Usage) => t(`usages.${u}.libelle`),
    /** Libellé court (« Éducation »), pour les listes et tableaux. */
    libelleCourt: (u: Usage) => t(`usages.${u}.court`),
    aide: (u: Usage) => t(`usages.${u}.aide`),
    avantages: (u: Usage) => t.raw(`usages.${u}.avantages`) as string[],
    avantagesCommuns: () => t.raw("avantages_communs") as string[],
    /** Complément de la phrase de B6 (« dans un documentaire »). */
    phrase: (u: Usage) => t(`usages.${u}.phrase`),
    /** « 2 ans », « 6 mois » ; null si la licence n'a pas de fin. */
    duree(debut: string, fin: string | null): string | null {
      const d = dureeLicence(debut, fin);
      if (!d) return null;
      return "ans" in d ? t("duree_ans", { ans: d.ans }) : t("duree_mois", { mois: d.mois });
    },
    /** « Le 17 novembre 2026 à 23 h 05 » (heure UTC, comme l'attestation). */
    dateHeure(iso: string): string {
      const d = new Date(iso);
      return t("le_a", {
        date: f.dateLongue(iso),
        heures: String(d.getUTCHours()).padStart(2, "0"),
        minutes: String(d.getUTCMinutes()).padStart(2, "0"),
      });
    },
  };
}

/**
 * Statuts proposés dans la demande éducation (B4) : la valeur française est enregistrée telle
 * quelle par l'API ; l'affichage passe par « licence.statuts.<clé> ».
 */
export const STATUTS_EDUCATION = [
  { cle: "enseignant", valeur: "Enseignant ou enseignante" },
  { cle: "etudiant", valeur: "Étudiant ou étudiante" },
  { cle: "chercheur", valeur: "Chercheur ou chercheuse" },
  { cle: "bibliothecaire", valeur: "Bibliothécaire ou documentaliste" },
  { cle: "mediateur", valeur: "Médiateur ou médiatrice culturelle" },
  { cle: "association", valeur: "Association éducative" },
] as const;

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



