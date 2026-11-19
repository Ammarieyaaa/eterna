import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageConditionsClient } from "./PageConditionsClient";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

/** Page /conditions : onglets « Pour les créateurs » et « Pour les archiveurs ». */
export default async function PageConditions({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  // Anciens liens : la confidentialité était un onglet, c'est maintenant sa propre page.
  if ((await searchParams).onglet === "confidentialite") redirect("/confidentialite");
  return <PageConditionsClient />;
}
