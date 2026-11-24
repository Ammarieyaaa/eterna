import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageAVerifierClient } from "./PageAVerifierClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("a_verifier.titre") };
}

/** Archives préparées par l'IA qui attendent la vérification et la signature de l'archiveur. */
export default function AVerifier() {
  return <PageAVerifierClient />;
}
