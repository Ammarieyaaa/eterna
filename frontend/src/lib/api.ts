/**
 * Client de l'API Eterna côté navigateur.
 * - base « /api » (réécrite vers l'API FastAPI par next.config.ts) ;
 * - cookie de session toujours envoyé (credentials: "include") ;
 * - toute réponse non 2xx lève une ErreurApi typée, avec un message dans la langue du site :
 *   celui de l'API (`detail`, traduit par l'API), sinon un message générique ci-dessous.
 */

import { normaliserLocale, type Locale } from "./i18n";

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

/**
 * Messages génériques, quand l'API n'en donne pas. Ils sont ici et non dans `messages/` :
 * une erreur peut naître hors de tout composant React (envoi d'un fichier, appel réseau).
 */
const MESSAGES: Record<Locale, Record<CodeErreur, string>> = {
  fr: {
    reseau: "Impossible de joindre Eterna. Vérifiez votre connexion, puis réessayez.",
    non_connecte: "Votre session a expiré. Connectez-vous de nouveau.",
    interdit: "Vous n'avez pas accès à cette page.",
    introuvable: "Ce contenu est introuvable.",
    conflit: "Ce contenu a été modifié entre-temps. Rechargez la page.",
    invalide: "Certaines informations ne sont pas valides.",
    trop_de_requetes: "Trop de tentatives. Patientez un instant, puis réessayez.",
    serveur: "Une erreur est survenue de notre côté. Réessayez dans un instant.",
  },
  en: {
    reseau: "Eterna can't be reached. Check your connection, then try again.",
    non_connecte: "Your session has expired. Sign in again.",
    interdit: "You don't have access to this page.",
    introuvable: "This content can't be found.",
    conflit: "This content was changed in the meantime. Reload the page.",
    invalide: "Some information isn't valid.",
    trop_de_requetes: "Too many attempts. Wait a moment, then try again.",
    serveur: "Something went wrong on our side. Try again in a moment.",
  },
  ar: {
    reseau: "تعذّر الاتصال بـ Eterna. تحقق من اتصالك، ثم حاول مجددًا.",
    non_connecte: "انتهت جلستك. سجّل الدخول من جديد.",
    interdit: "لا يحق لك الوصول إلى هذه الصفحة.",
    introuvable: "هذا المحتوى غير موجود.",
    conflit: "تغيّر هذا المحتوى في الأثناء. أعد تحميل الصفحة.",
    invalide: "بعض المعلومات غير صالحة.",
    trop_de_requetes: "محاولات كثيرة جدًا. انتظر قليلًا، ثم حاول مجددًا.",
    serveur: "حدث خطأ من جهتنا. حاول مجددًا بعد قليل.",
  },
};

/** Langue de la page (attribut `lang` de <html>, posé par le layout) ; le français hors navigateur. */
function langueDeLaPage(): Locale {
  return normaliserLocale(typeof document === "undefined" ? undefined : document.documentElement.lang);
}

export class ErreurApi extends Error {
  readonly code: CodeErreur;
  readonly statut: number;
  readonly details: unknown;

  constructor(code: CodeErreur, statut: number, message?: string, details?: unknown) {
    super(message ?? MESSAGES[langueDeLaPage()][code]);
    this.name = "ErreurApi";
    this.code = code;
    this.statut = statut;
    this.details = details;
  }
}

/**
 * Message d'origine (en français) d'une erreur de l'API. L'API traduit `detail` dans la langue
 * du site et garde l'original dans `detail_fr` : c'est lui qu'on compare pour reconnaître un cas.
 */
export function messageOriginal(e: ErreurApi): string {
  const original = (e.details as { detail_fr?: unknown } | null)?.detail_fr;
  return typeof original === "string" ? original : e.message;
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
