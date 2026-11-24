import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { lireSession } from "@/lib/session";
import { PageLicenceClient } from "./PageLicenceClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("choisir_licence.titre") };
}

/** B4 · Choisir une licence (maquette docs/maquettes/B4.jpg). Ouvert à tous ; connexion demandée au moment de continuer. */
export default async function Licence({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ usage?: string }>;
}) {
  const [{ id }, { usage }, utilisateur] = await Promise.all([params, searchParams, lireSession()]);
  // « Renouveler » (Mon espace) ouvre directement l'usage éducation.
  const usageInitial = usage === "education" || usage === "reseaux" ? usage : "documentaire";
  return <PageLicenceClient sequenceId={id} connecte={utilisateur !== null} usageInitial={usageInitial} />;
}
