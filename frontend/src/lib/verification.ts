/**
 * Vérification et signature d'une archive (C5 à C10) : types de l'API et calculs d'affichage.
 * Règle 9 : rien n'est publié sans la signature de l'archiveur.
 */

import { formaterPrix } from "./recherche";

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

export type PrixPropose = {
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

/** Case de C10 pour une étape dont l'écran (C5, C6, C8, C9) n'existe pas encore. */
export const CASES_ETAPES: Record<string, string> = {
  sequences: "J'ai vérifié le découpage en séquences",
  titres: "J'ai vérifié les titres et descriptions",
  transcription: "J'ai relu la transcription",
  sous_titres: "J'ai relu les sous-titres",
  droits: "J'ai vérifié les droits et accords",
  prix: "J'ai vérifié les prix proposés",
};

/** Une séquence est bloquée si un accord de personne filmée manque (même règle que l'API). */
export function estBloquee(s: SequenceAVerifier): boolean {
  return s.accords.some((a) => a.statut !== "accord");
}

export type Recapitulatif = {
  publiees: number;
  bloquees: number;
  prix: string | null;
  usages: string;
};

export function recapitulatif(sequences: SequenceAVerifier[]): Recapitulatif {
  const bloquees = sequences.filter(estBloquee).length;
  const prix = sequences.map((s) => s.prix_documentaire_millimes).filter((p): p is number => !!p);
  let textePrix: string | null = null;
  if (prix.length) {
    const min = Math.min(...prix);
    const max = Math.max(...prix);
    textePrix = min === max ? formaterPrix(min) : `de ${formaterPrix(min).replace(" DT", "")} à ${formaterPrix(max)}`;
  }
  return {
    publiees: sequences.length - bloquees,
    bloquees,
    prix: textePrix,
    usages: prix.length ? "documentaire, éducation, réseaux sociaux" : "éducation",
  };
}

/**
 * Aperçu du texte d'engagement, construit comme l'API (`texte_engagement`) :
 * c'est l'API qui écrit le texte définitif dans l'attestation.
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
