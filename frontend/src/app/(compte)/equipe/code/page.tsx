import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageCodeEquipeClient } from "./PageCodeEquipeClient";
import { suiteAdmin } from "./suite";

export const metadata: Metadata = {
  title: "Code de sécurité",
  description: "Second facteur des comptes de l'équipe Eterna.",
};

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
