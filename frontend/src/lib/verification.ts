/**
 * Vérification et signature d'une archive (C5 à C10) : types de l'API et calculs d'affichage.
 * Règle 9 : rien n'est publié sans la signature de l'archiveur.
 */

import { useTranslations } from "next-intl";

export type EtapeVerification = {
  etape: "sequences" | "titres" | "transcription" | "sous_titres" | "droits" | "prix" | string;
  libelle: string;
  requise: boolean;
  validee: boolean;
  detail: string | null;
};

export type EtatVerification = {
  archive_id: string;
  statut_archive: string;
  etapes: EtapeVerification[];
  signature_possible: boolean;
};

/** Éléments de la raison d'un prix proposé (absents des propositions plus anciennes). */
export type ElementsPrix = {
  duree_s: number;
  taille: "courte" | "normale" | "longue";
  decennie: number | null;
  epoque: "inconnue" | "tres_ancienne" | "ancienne" | "moderne" | "recente";
  proches: number;
  concurrence: "nulle" | "faible" | "forte";
};

export type PrixPropose = {
  elements?: ElementsPrix;
  prix_documentaire_millimes: number;
  fourchette_basse_millimes: number;
  fourchette_haute_millimes: number;
  prix_reseaux_millimes: number;
  raison: string;
  propose_par: "ia";
};

export type SequenceAVerifier = {
  id: string;
  numero: number;
  debut_s?: number;
  fin_s?: number;
  raison_coupure?: string | null;
  titre: string | null;
  description?: string | null;
  lieu?: string | null;
  annee?: number | null;
  mots_cles?: string[] | null;
  prix_documentaire_millimes: number | null;
  /** Proposition de l'IA (P-05), en millimes ; l'archiveur l'accepte ou la change en C9. */
  prix_propose?: PrixPropose | null;
  statut: string;
  /** Liens signés courts vers la vignette et l'aperçu de la séquence (pour choisir et relire). */
  vignette?: string | null;
  apercu?: string | null;
  validations: string[];
  accords: Array<{ id: string; description: string | null; statut: string }>;
};

/** Écran de chaque étape du fil (C5 à C10). La transcription n'a pas d'écran : elle se confirme en C10. */
export const ROUTES_ETAPES: Record<string, string> = {
  sequences: "sequences",
  titres: "titres",
  sous_titres: "sous-titres",
  droits: "droits",
  prix: "prix",
  signature: "signer",
};

export function urlEtape(archiveId: string, etape: string): string {
  return `/archiveur/archives/${archiveId}/verifier/${ROUTES_ETAPES[etape] ?? "signer"}`;
}

/** Étapes du fil qui ont un écran, dans l'ordre, signature comprise. */
function fil(etapes: EtapeVerification[]): string[] {
  return [...etapes.filter((e) => e.requise && ROUTES_ETAPES[e.etape]).map((e) => e.etape), "signature"];
}

/** Étape suivante demandée au dépôt (la signature en dernier). */
export function etapeSuivante(etapes: EtapeVerification[], actuelle: string): string {
  const liste = fil(etapes);
  const i = liste.indexOf(actuelle);
  return liste[Math.min(i + 1, liste.length - 1)] ?? "signature";
}

/** Étape précédente, ou null s'il n'y en a pas (retour à « Mes archives »). */
export function etapePrecedente(etapes: EtapeVerification[], actuelle: string): string | null {
  const liste = fil(etapes);
  const i = liste.indexOf(actuelle);
  return i > 0 ? liste[i - 1]! : null;
}

/** 102 s → « 01:42 ». */
export function minutesSecondes(secondes: number): string {
  const total = Math.max(0, Math.round(secondes));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Étapes qui ont une case à cocher en C10 (libellés : « signer.cases.<étape> » des traductions). */
export const CASES_ETAPES = ["sequences", "titres", "transcription", "sous_titres", "droits", "prix"] as const;
export type CaseEtape = (typeof CASES_ETAPES)[number];
export function estCaseEtape(etape: string): etape is CaseEtape {
  return (CASES_ETAPES as readonly string[]).includes(etape);
}

/** Une séquence est bloquée si un accord de personne filmée manque (même règle que l'API). */
export function estBloquee(s: SequenceAVerifier): boolean {
  return s.accords.some((a) => a.statut !== "accord");
}

/** Ce qui sera publié ; l'écran met les nombres en phrases, dans sa langue. */
export type Recapitulatif = {
  publiees: number;
  bloquees: number;
  /** Prix documentaire le plus bas et le plus haut, en millimes ; null sans prix. */
  prixMin: number | null;
  prixMax: number | null;
  /** Vrai si des licences payantes sont possibles (sinon, l'éducation seule). */
  usagesPayants: boolean;
};

export function recapitulatif(sequences: SequenceAVerifier[]): Recapitulatif {
  const bloquees = sequences.filter(estBloquee).length;
  const prix = sequences.map((s) => s.prix_documentaire_millimes).filter((p): p is number => !!p);
  return {
    publiees: sequences.length - bloquees,
    bloquees,
    prixMin: prix.length ? Math.min(...prix) : null,
    prixMax: prix.length ? Math.max(...prix) : null,
    usagesPayants: prix.length > 0,
  };
}

/**
 * Aperçu du texte d'engagement, construit comme l'API (`texte_engagement`) : c'est l'API qui
 * écrit le texte définitif dans l'attestation, toujours en français (il a valeur juridique).
 * L'écran de signature en montre aussi la traduction quand l'interface n'est pas en français.
 */
export function texteEngagement(p: {
  nom: string;
  organisation: string | null;
  nombre: number;
  titres: boolean;
  sousTitres: boolean;
  prix: boolean;
}): string {
  const relus = ["la transcription"];
  if (p.titres) relus.unshift("les titres, les descriptions");
  if (p.sousTitres) relus.push("les sous-titres");
  const relu = relus.length > 1 ? `${relus.slice(0, -1).join(", ")} et ${relus.at(-1)}` : relus[0];
  // « Je, Amel Haddad, certifie » : le nom est toujours entre deux virgules.
  const auNom = p.organisation ? `, au nom de « ${p.organisation} »,` : ",";
  const sequences =
    p.nombre === 1 ? "cette séquence" : p.nombre > 1 ? `ces ${p.nombre} séquences` : "cette archive";
  const prix = p.prix ? " et fixer moi-même ces prix" : "";
  const nom = p.nom.trim() || "…";
  return (
    `« Je, ${nom}${auNom} certifie avoir relu ${relu} de ${sequences}, ` +
    `détenir les droits de cette archive, disposer de l'accord des personnes filmées${prix}. ` +
    "J'assume la responsabilité de ces informations. »"
  );
}

/** « +216 71 000 482 » → « +216 •• ••• 482 ». */
export function telephoneMasque(telephone: string | null | undefined): string | null {
  if (!telephone) return null;
  const chiffres = telephone.replace(/\D/g, "");
  if (chiffres.length < 6) return null;
  const indicatif = telephone.trim().startsWith("+") ? `+${chiffres.slice(0, 3)} ` : "";
  return `${indicatif}•• ••• ${chiffres.slice(-3)}`;
}

/**
 * Nom d'une étape dans la langue du site. L'API envoie un libellé en français ; l'interface
 * le traduit par l'identifiant de l'étape, et garde le libellé reçu pour une étape inconnue.
 */
export function useNomEtape() {
  const t = useTranslations("etapes");
  const nom = (groupe: "verification" | "preparation", etape: string | undefined, libelle: string | undefined) => {
    const cle = `${groupe}.${etape}`;
    return etape && t.has(cle as never) ? t(cle as never) : (libelle ?? "");
  };
  return {
    verification: (e: { etape: string; libelle: string }) => nom("verification", e.etape, e.libelle),
    preparation: (e: { etape?: string; libelle?: string }) => nom("preparation", e.etape, e.libelle),
  };
}

/** Motifs de blocage écrits par l'API (services/retraits.py, signature.py, api/archiveur.py). */
const MOTIFS_BLOCAGE: Record<string, string> = {
  "accord manquant": "accord_manquant",
  "demande de retrait": "demande_retrait",
  "retirée à la demande d'une personne filmée": "retiree_personne",
  "Retirée par son archiveur.": "retiree_archiveur",
};

/** Motif de blocage dans la langue du site ; un motif inconnu est rendu tel quel, et null par « bloquée ». */
export function useMotifBlocage() {
  const t = useTranslations("motifs_blocage");
  return (motif: string | null | undefined): string => {
    if (!motif) return t("bloquee");
    const cle = MOTIFS_BLOCAGE[motif];
    return cle ? t(cle as never) : motif;
  };
}
