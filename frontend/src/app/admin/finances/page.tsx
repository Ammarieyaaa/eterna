import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageFinancesClient } from "./PageFinancesClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("admin_finances.titre") };
}

/** D5 · Finances : parts 80/20, virements, remboursements (maquette docs/maquettes/D5.jpg). */
export default function Finances() {
  return <PageFinancesClient />;
}
