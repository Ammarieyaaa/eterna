import type { Metadata } from "next";
import { PageNouveauMotDePasseClient } from "./PageNouveauMotDePasseClient";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

/** Lien reçu après « Mot de passe oublié » : /mot-de-passe/nouveau?jeton=… */
export default async function NouveauMotDePasse({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  return <PageNouveauMotDePasseClient jeton={jeton ?? ""} />;
}
