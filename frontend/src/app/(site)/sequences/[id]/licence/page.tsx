import type { Metadata } from "next";
import { lireSession } from "@/lib/session";
import { PageLicenceClient } from "./PageLicenceClient";

export const metadata: Metadata = { title: "Choisir votre licence" };

/** B4 · Choisir une licence (maquette docs/maquettes/B4.jpg). Ouvert à tous ; connexion demandée au moment de continuer. */
export default async function Licence({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  return <PageLicenceClient sequenceId={id} connecte={utilisateur !== null} />;
}
