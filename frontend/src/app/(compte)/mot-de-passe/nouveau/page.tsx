import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageNouveauMotDePasseClient } from "./PageNouveauMotDePasseClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("nouveau_mot_de_passe.titre") };
}

/** Lien reçu après « Mot de passe oublié » : /mot-de-passe/nouveau?jeton=… */
export default async function NouveauMotDePasse({ searchParams }: { searchParams: Promise<{ jeton?: string }> }) {
  const { jeton } = await searchParams;
  return <PageNouveauMotDePasseClient jeton={jeton ?? ""} />;
}
