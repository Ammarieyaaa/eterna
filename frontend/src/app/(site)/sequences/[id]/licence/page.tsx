import type { Metadata } from "next";
import { lireSession } from "@/lib/session";
import { PageLicenceClient } from "./PageLicenceClient";

export const metadata: Metadata = { title: "Choisir votre licence" };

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
