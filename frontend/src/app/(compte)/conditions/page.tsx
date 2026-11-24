import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { PageConditionsClient } from "./PageConditionsClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("conditions.titre") };
}

/** Page /conditions : onglets « Pour les créateurs » et « Pour les archiveurs ». */
export default async function PageConditions({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  // Anciens liens : la confidentialité était un onglet, c'est maintenant sa propre page.
  if ((await searchParams).onglet === "confidentialite") redirect("/confidentialite");
  return <PageConditionsClient />;
}
