import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageTableauAdminClient } from "./PageTableauAdminClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("admin_tableau.titre") };
}

/** D1 · Tableau de bord de l'équipe Eterna (maquette docs/maquettes/D1.jpg). */
export default function TableauDeBordAdmin() {
  return <PageTableauAdminClient />;
}
