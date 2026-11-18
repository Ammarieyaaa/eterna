import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageMonEspaceClient } from "./PageMonEspaceClient";

export const metadata: Metadata = { title: "Mon espace" };

/** B8 · Mon espace du créateur (maquette docs/maquettes/B8.jpg). Connexion obligatoire. */
export default async function MonEspace() {
  const utilisateur = await lireSession();
  if (!utilisateur) redirect(urlConnexion("/mon-espace"));
  return <PageMonEspaceClient />;
}
