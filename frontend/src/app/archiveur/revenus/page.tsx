import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageRevenusClient } from "./PageRevenusClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("revenus.titre"), description: t("revenus.description") };
}

/** C12 · Revenus de l'archiveur (maquette docs/maquettes/C12.jpg). */
export default function PageRevenus() {
  return <PageRevenusClient />;
}
