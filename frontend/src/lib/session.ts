import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role, Utilisateur } from "./utilisateur";

const API_URL_INTERNE = process.env.API_URL_INTERNE ?? "http://localhost:8000";

/**
 * Session fictive pour travailler sur l'interface sans l'API (S-02 pas encore livré).
 * Ne fonctionne qu'en développement : ETERNA_SESSION_FICTIVE=createur|archiveur|admin.
 */
function sessionFictive(): Utilisateur | null {
  const role = process.env.ETERNA_SESSION_FICTIVE as Role | undefined;
  if (process.env.NODE_ENV === "production" || !role) return null;
  const comptes: Record<Role, Utilisateur> = {
    createur: { id: "fictif-createur", nom: "Nadia Benali", courriel: "nadia.benali@exemple.com", role },
    archiveur: { id: "fictif-archiveur", nom: "Fonds Mémoire du Sud", courriel: "fonds@exemple.com", role, fonction: "Archiveur" },
    admin: { id: "fictif-admin", nom: "Ines", courriel: "ines@eterna.exemple", role, fonction: "Équipe Eterna, modération" },
  };
  return comptes[role] ?? null;
}

/**
 * Lit le compte connecté auprès de l'API (`GET /comptes/moi`), en transmettant le cookie.
 * Renvoie null si personne n'est connecté ou si l'API ne répond pas.
 */
export async function lireSession(): Promise<Utilisateur | null> {
  const fictive = sessionFictive();
  if (fictive) return fictive;

  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  try {
    const reponse = await fetch(`${API_URL_INTERNE}/comptes/moi`, {
      headers: { cookie, Accept: "application/json" },
      cache: "no-store",
    });
    if (!reponse.ok) return null;
    // L'API renvoie « email » ; l'interface l'appelle « courriel ».
    const brut = (await reponse.json()) as Utilisateur & { email?: string };
    return { ...brut, courriel: brut.courriel ?? brut.email ?? "" };
  } catch {
    return null;
  }
}

/**
 * Lecture d'une route de l'API depuis un composant serveur (compteurs des menus), avec le
 * cookie de la session. Renvoie null en cas d'erreur : un compteur manquant ne casse pas la page.
 */
export async function lireApiServeur<T>(chemin: string): Promise<T | null> {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  try {
    const reponse = await fetch(`${API_URL_INTERNE}${chemin}`, {
      headers: { cookie, Accept: "application/json" },
      cache: "no-store",
    });
    return reponse.ok ? ((await reponse.json()) as T) : null;
  } catch {
    return null;
  }
}

/**
 * Lecture d'une route de l'API depuis un composant serveur (compteurs des menus), avec le
 * cookie de la session. Renvoie null en cas d'erreur : un compteur manquant ne casse pas la page.
 */
export async function lireApiServeur<T>(chemin: string): Promise<T | null> {
  const cookie = (await cookies()).toString();
  if (!cookie) return null;
  try {
    const reponse = await fetch(`${API_URL_INTERNE}${chemin}`, {
      headers: { cookie, Accept: "application/json" },
      cache: "no-store",
    });
    return reponse.ok ? ((await reponse.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Chemin demandé, posé par src/middleware.ts (les layouts ne le reçoivent pas autrement). */
async function cheminDemande(repli: string): Promise<string> {
  return (await headers()).get("x-eterna-chemin") ?? repli;
}

export function urlConnexion(suite: string): string {
  return `/connexion?suite=${encodeURIComponent(suite)}`;
}

/**
 * Exige un compte du rôle donné ; sinon redirige vers /connexion?suite=<page demandée>.
 * À appeler en tête des layouts protégés (archiveur, admin).
 */
export async function exigerRole(role: Role, repli: string): Promise<Utilisateur> {
  const utilisateur = await lireSession();
  if (!utilisateur || utilisateur.role !== role) {
    redirect(urlConnexion(await cheminDemande(repli)));
  }
  return utilisateur;
}
