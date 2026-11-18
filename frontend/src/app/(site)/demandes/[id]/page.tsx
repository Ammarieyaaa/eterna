import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageDemandeClient } from "./PageDemandeClient";

export const metadata: Metadata = {
  title: "Demande éducation envoyée",
  description: "Suivi de votre demande de licence éducation et recherche sur Eterna.",
};

/** B9 · Demande éducation envoyée (maquette docs/maquettes/B9.jpg). Réservé au créateur connecté. */
export default async function PageDemande({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  if (!utilisateur) redirect(urlConnexion(`/demandes/${id}`));
  return <PageDemandeClient demandeId={id} />;
}
