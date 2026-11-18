/**
 * Client de l'API Eterna côté navigateur.
 * - base « /api » (réécrite vers l'API FastAPI par next.config.ts) ;
 * - cookie de session toujours envoyé (credentials: "include") ;
 * - toute réponse non 2xx lève une ErreurApi typée, avec un message en français.
 */

export const BASE_API = "/api";

export type CodeErreur =
  | "reseau" // le serveur n'a pas répondu
  | "non_connecte" // 401
  | "interdit" // 403
  | "introuvable" // 404
  | "conflit" // 409
  | "invalide" // 400 ou 422
  | "trop_de_requetes" // 429
  | "serveur"; // 5xx ou autre

const MESSAGES: Record<CodeErreur, string> = {
  reseau: "Impossible de joindre Eterna. Vérifiez votre connexion, puis réessayez.",
  non_connecte: "Votre session a expiré. Connectez-vous de nouveau.",
  interdit: "Vous n'avez pas accès à cette page.",
  introuvable: "Ce contenu est introuvable.",
  conflit: "Ce contenu a été modifié entre-temps. Rechargez la page.",
  invalide: "Certaines informations ne sont pas valides.",
  trop_de_requetes: "Trop de tentatives. Patientez un instant, puis réessayez.",
  serveur: "Une erreur est survenue de notre côté. Réessayez dans un instant.",
};

export class ErreurApi extends Error {
  readonly code: CodeErreur;
  readonly statut: number;
  readonly details: unknown;

  constructor(code: CodeErreur, statut: number, message?: string, details?: unknown) {
    super(message ?? MESSAGES[code]);
    this.name = "ErreurApi";
    this.code = code;
    this.statut = statut;
    this.details = details;
  }
}

export function codePourStatut(statut: number): CodeErreur {
  if (statut === 401) return "non_connecte";
  if (statut === 403) return "interdit";
  if (statut === 404) return "introuvable";
  if (statut === 409) return "conflit";
  if (statut === 400 || statut === 422) return "invalide";
  if (statut === 429) return "trop_de_requetes";
  return "serveur";
}

type Options = Omit<RequestInit, "body"> & { corps?: unknown };

export async function requete<T>(chemin: string, { corps, headers, ...options }: Options = {}): Promise<T> {
  const estFormulaire = typeof FormData !== "undefined" && corps instanceof FormData;
  let reponse: Response;
  try {
    reponse = await fetch(`${BASE_API}${chemin}`, {
      ...options,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(corps !== undefined && !estFormulaire ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: corps === undefined ? undefined : estFormulaire ? (corps as FormData) : JSON.stringify(corps),
    });
  } catch (cause) {
    throw new ErreurApi("reseau", 0, undefined, cause);
  }

  if (!reponse.ok) {
    const details = await lireJson(reponse);
    // FastAPI renvoie { detail: "..." } : on garde ce message s'il est lisible.
    const detail = (details as { detail?: unknown } | null)?.detail;
    const code = codePourStatut(reponse.status);
    throw new ErreurApi(code, reponse.status, typeof detail === "string" ? detail : undefined, details);
  }

  if (reponse.status === 204) return undefined as T;
  return (await lireJson(reponse)) as T;
}

async function lireJson(reponse: Response): Promise<unknown> {
  const texte = await reponse.text();
  if (!texte) return null;
  try {
    return JSON.parse(texte);
  } catch {
    return texte;
  }
}

export const api = {
  lire: <T>(chemin: string, options?: Options) => requete<T>(chemin, { ...options, method: "GET" }),
  creer: <T>(chemin: string, corps?: unknown, options?: Options) =>
    requete<T>(chemin, { ...options, method: "POST", corps }),
  modifier: <T>(chemin: string, corps?: unknown, options?: Options) =>
    requete<T>(chemin, { ...options, method: "PATCH", corps }),
  supprimer: <T>(chemin: string, options?: Options) => requete<T>(chemin, { ...options, method: "DELETE" }),
};
