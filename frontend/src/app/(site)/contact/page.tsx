import type { Metadata } from "next";
import { lireSession } from "@/lib/session";
import { PageContactClient } from "./PageContactClient";

export const metadata: Metadata = { title: "Nous écrire" };

/** « Nous écrire » (pied de page) : un message à l'équipe Eterna, sans compte. */
export default async function Contact() {
  const utilisateur = await lireSession();
  return <PageContactClient nom={utilisateur?.nom ?? ""} courriel={utilisateur?.courriel ?? ""} />;
}
