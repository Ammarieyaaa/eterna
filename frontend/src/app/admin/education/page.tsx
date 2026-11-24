import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageEducationClient } from "./PageEducationClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("admin_education.titre") };
}

/** D2 · Demandes de licence éducation (maquette docs/maquettes/D2.jpg). Réservé à l'équipe (layout admin). */
export default function Education() {
  return <PageEducationClient />;
}
