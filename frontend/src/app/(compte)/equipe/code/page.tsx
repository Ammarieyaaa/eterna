import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageCodeEquipeClient } from "./PageCodeEquipeClient";
import { suiteAdmin } from "./suite";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("code_equipe.titre"), description: t("code_equipe.description") };
}

/** A4 · Code de sécurité : second facteur de l'équipe Eterna avant l'espace admin. */
export default async function CodeEquipe({
  searchParams,
}: {
  searchParams: Promise<{ suite?: string }>;
}) {
  const suite = suiteAdmin((await searchParams).suite);
  const utilisateur = await lireSession();
  if (!utilisateur) redirect(urlConnexion(`/equipe/code?suite=${encodeURIComponent(suite)}`));
  if (utilisateur.role !== "admin") redirect("/");
  if (!utilisateur.code_requis) redirect(suite);
  return <PageCodeEquipeClient suite={suite} />;
}
