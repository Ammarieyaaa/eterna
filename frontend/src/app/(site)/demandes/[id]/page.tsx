import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageDemandeClient } from "./PageDemandeClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("demande_education.titre"), description: t("demande_education.description") };
}

/** B9 · Demande éducation envoyée (maquette docs/maquettes/B9.jpg). Réservé au créateur connecté. */
export default async function PageDemande({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  if (!utilisateur) redirect(urlConnexion(`/demandes/${id}`));
  return <PageDemandeClient demandeId={id} />;
}
