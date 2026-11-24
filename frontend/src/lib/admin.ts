/** Espace de l'équipe Eterna (D1 à D6) : types de l'API et libellés lisibles du journal. */

import { useTranslations } from "next-intl";
import { useFormats } from "./formats";

export type LigneActivite = {
  horodatage: string;
  action: string;
  acteur: string;
  objet_type: string | null;
};

export type Resume = {
  licences_du_mois: number;
  ventes_du_mois_millimes: number;
  part_eterna_du_mois_millimes: number;
  en_attente: {
    education: number;
    retraits: number;
    signalements: number;
    messages?: number;
    archiveurs?: number;
  };
};

/** Données des graphiques de D1 (GET /admin/statistiques) : rien n'y est extrapolé. */
export type Statistiques = {
  jours: Array<{ date: string; licences: number; montant_millimes: number }>;
  usages: Partial<Record<"documentaire" | "reseaux" | "education", number>>;
  sequences: Partial<Record<"brouillon" | "publiee" | "bloquee", number>>;
  archives: Partial<Record<string, number>>;
  secondes_archives: number;
  langues: Array<{ code: string; archives: number }>;
};

export type Tableau = {
  periode: string;
  archiveurs_actifs: number;
  nouveaux_archiveurs_mois: number;
  sequences_publiees: number;
  licences_gratuites_mois: number;
  virements_a_verser: { archiveurs: number; montant_millimes: number };
  activite: LigneActivite[];
};

export type MessageContact = {
  id: string;
  nom: string;
  email: string;
  sujet: string;
  message: string;
  statut: "nouveau" | "traite";
  cree_le: string;
};

export type ArchiveurAdmin = {
  id: string;
  organisation: string | null;
  nom: string;
  email: string;
  cree_le: string;
  statut: "a_verifier" | "verifie" | "refuse";
  motif: string | null;
  verifie_le: string | null;
  verifie_par: string | null;
  document: string | null;
  archives: number;
};

export type Virement = {
  archiveur_id: string;
  archiveur: string;
  licences: number;
  montant_millimes: number;
  rib_fin: string | null;
  statut: "pret" | "compte_manquant" | "verse";
};

export type Finances = {
  periode: string;
  mode_demo: boolean;
  licences_payantes: { nombre: number; montant_millimes: number };
  part_archiveurs_millimes: number;
  part_eterna_millimes: number;
  remboursements: { nombre: number; montant_millimes: number };
  virements: Virement[];
  remboursements_lignes: Array<{
    licence: string;
    acheteur: string;
    sequence: string | null;
    montant_millimes: number;
    date: string;
    raison: string;
  }>;
};

export type LigneJournal = LigneActivite & {
  id: number;
  objet_id: string | null;
  details: Record<string, unknown>;
};

/** Sujets du formulaire « Nous écrire » (valeurs de l'API) ; libellés : « admin.sujets ». */
export const SUJETS_CONTACT = ["question", "archives", "droits", "presse", "autre"] as const;

/** Filtres du journal (valeurs de l'API) ; libellés : « admin.categories ». */
export const CATEGORIES_JOURNAL = ["", "signatures", "licences", "decisions", "connexions"] as const;

/** Action du journal (« licence.education.demandee ») → clé de traduction (« licence_education_demandee »). */
function cleAction(action: string): string {
  return `actions.${action.replaceAll(".", "_")}`;
}

/**
 * Textes de l'espace de l'équipe dans la langue active (espace « admin » des traductions) :
 * sujets, actions du journal, catégories, dates et mois.
 */
export function useTextesAdmin() {
  const t = useTranslations("admin");
  const f = useFormats();
  return {
    sujet: (valeur: string) => (t.has(`sujets.${valeur}` as never) ? t(`sujets.${valeur}` as never) : valeur),
    /** Ce que veut dire chaque action du journal, en une phrase ; une action inconnue reste telle quelle. */
    action: (action: string) => (t.has(cleAction(action) as never) ? t(cleAction(action) as never) : action),
    categorie: (valeur: (typeof CATEGORIES_JOURNAL)[number]) => t(`categories.${valeur || "tout"}`),
    /** « 18 nov., 14 h 32 » */
    dateHeure(iso: string): string {
      const d = new Date(iso);
      return t("date_heure", {
        jour: f.date(d, { day: "numeric", month: "short" }),
        heures: String(d.getHours()).padStart(2, "0"),
        minutes: String(d.getMinutes()).padStart(2, "0"),
      });
    },
    /** « 2026-11 » → « novembre 2026 » */
    moisLong(periode: string): string {
      const [annee, mois] = periode.split("-").map(Number);
      return f.date(new Date(annee!, mois! - 1, 1), { month: "long", year: "numeric" });
    },
    /** Mois suivant la période, pour « Virements du 1er décembre ». */
    premierDuMoisSuivant(periode: string): string {
      const [annee, mois] = periode.split("-").map(Number);
      const jour = f.date(new Date(annee!, mois!, 1), { day: "numeric", month: "long" });
      return f.locale === "fr" ? jour.replace(/^1 /, "1er ") : jour;
    },
  };
}
