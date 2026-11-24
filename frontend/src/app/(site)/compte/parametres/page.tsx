import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageParametresClient } from "./PageParametresClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("parametres_compte.titre") };
}

/** B10 · Paramètres du compte du créateur. L'archiveur a les siens (C13), l'équipe son espace. */
export default async function ParametresCompte() {
  const utilisateur = await lireSession();
  if (!utilisateur) redirect(urlConnexion("/compte/parametres"));
  if (utilisateur.role === "archiveur") redirect("/archiveur/parametres");
  if (utilisateur.role === "admin") redirect("/admin");
  return <PageParametresClient />;
}
