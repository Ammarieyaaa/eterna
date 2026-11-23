/**
 * Dépôt d'une archive (C3) : formulaire envoyé à `POST /api/archives` (multipart),
 * avec la progression de l'envoi. `fetch` ne donne pas cette progression : on passe par XMLHttpRequest.
 */

import { BASE_API, codePourStatut, ErreurApi } from "./api";
import { LANGUES } from "./recherche";

/** Limite affichée et vérifiée avant l'envoi (le serveur vérifie aussi : TAILLE_MAX_ENVOI_MO). */
export const TAILLE_MAX_OCTETS = 4 * 1024 * 1024 * 1024;

/** Ce que l'archiveur demande à l'IA (règle 8). Mêmes noms que `OptionsIA` côté API. */
export type OptionsIA = {
  sequences: boolean;
  sous_titres: boolean;
  langues_sous_titres: string[];
  titres: boolean;
  prix: boolean;
  /** Décochée par défaut : l'original n'est jamais modifié, la restauration est une couche à part. */
  restauration: boolean;
};

export const OPTIONS_PAR_DEFAUT: OptionsIA = {
  sequences: true,
  sous_titres: true,
  langues_sous_titres: ["fr"],
  titres: true,
  prix: true,
  restauration: false,
};

export type Depot = {
  fichier: File;
  titre: string;
  annee: string;
  lieu: string;
  langues: string;
  description: string;
  options: OptionsIA;
  droitsDetenus: boolean;
  accordPersonnes: boolean;
  /** Licence éducation gratuite, sur justificatif : cochée par défaut. */
  educationGratuite: boolean;
  formulaires: File[];
  conditionsAcceptees: boolean;
};

export type ArchiveDeposee = { id: string; titre: string; statut: string };

/** Nom affiché → code de langue (« Derja, arabe » → ["derja", "ar"]). Un nom inconnu est gardé en minuscules. */
export function codesLangues(texte: string): string[] {
  const parNom = new Map<string, string>();
  for (const [code, nom] of Object.entries(LANGUES)) {
    if (!parNom.has(nom)) parNom.set(nom, code);
  }
  parNom.set("anglais", "en");
  const codes = texte
    .split(/[,;]/)
    .map((v) => v.trim().toLocaleLowerCase("fr"))
    .filter(Boolean)
    .map((v) => parNom.get(v) ?? v);
  return [...new Set(codes)];
}

/** 4 320 s → « 1 h 12 min » ; 95 s → « 1 min 35 ». */
export function dureeLisible(secondes: number): string {
  const total = Math.max(0, Math.round(secondes));
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${String(min).padStart(2, "0")} min`;
  if (min > 0) return `${min} min ${String(s).padStart(2, "0")}`;
  return `${s} s`;
}

export function formulaireDepot(d: Depot): FormData {
  const corps = new FormData();
  corps.append("fichier", d.fichier);
  corps.append("titre", d.titre.trim());
  if (d.annee.trim()) corps.append("annee", d.annee.trim());
  if (d.lieu.trim()) corps.append("lieu", d.lieu.trim());
  const langues = codesLangues(d.langues);
  if (langues.length) corps.append("langues", langues.join(","));
  if (d.description.trim()) corps.append("description", d.description.trim());
  corps.append("options", JSON.stringify(d.options));
  corps.append("droits_detenus", String(d.droitsDetenus));
  corps.append("accord_personnes", String(d.accordPersonnes));
  corps.append("education_gratuite", String(d.educationGratuite));
  corps.append("conditions_acceptees", String(d.conditionsAcceptees));
  for (const f of d.formulaires) corps.append("formulaires_accord", f);
  return corps;
}

/** Envoie le dépôt ; `progression` reçoit un pourcentage de 0 à 100. */
export function envoyerDepot(d: Depot, progression: (pourcent: number) => void): Promise<ArchiveDeposee> {
  return new Promise((resoudre, rejeter) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE_API}/archives`);
    xhr.withCredentials = true;
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) progression(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const corps = xhr.response as { detail?: unknown } | null;
      if (xhr.status >= 200 && xhr.status < 300) {
        resoudre(corps as ArchiveDeposee);
        return;
      }
      const detail = typeof corps?.detail === "string" ? corps.detail : undefined;
      rejeter(new ErreurApi(codePourStatut(xhr.status), xhr.status, detail, corps));
    };
    xhr.onerror = () => rejeter(new ErreurApi("reseau", 0));
    xhr.send(formulaireDepot(d));
  });
}
