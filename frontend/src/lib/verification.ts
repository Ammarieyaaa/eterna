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

export type SequenceAVerifier = {
  id: string;
  numero: number;
  titre: string | null;
  prix_documentaire_millimes: number | null;
  statut: string;
  validations: string[];
  accords: Array<{ id: string; description: string | null; statut: string }>;
};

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
  const auNom = p.organisation ? `, au nom de « ${p.organisation} »,` : "";
  const pluriel = p.nombre > 1 ? "s" : "";
  const prix = p.prix ? " et fixer moi-même ces prix" : "";
  const nom = p.nom.trim() || "…";
  return (
    `« Je, ${nom}${auNom} certifie avoir relu ${relu} de ${p.nombre === 1 ? "cette" : "ces"} ${p.nombre} ` +
    `séquence${pluriel}, détenir les droits de cette archive, disposer de l'accord des personnes filmées${prix}. ` +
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
