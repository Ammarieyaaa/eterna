import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { lireSession } from "@/lib/session";
import { PageContactClient } from "./PageContactClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("contact.titre") };
}

/** « Nous écrire » (pied de page) : un message à l'équipe Eterna, sans compte. */
export default async function Contact() {
  const utilisateur = await lireSession();
  return <PageContactClient nom={utilisateur?.nom ?? ""} courriel={utilisateur?.courriel ?? ""} />;
}
