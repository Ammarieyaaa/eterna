import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageArchiveursClient } from "./PageArchiveursClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("admin_archiveurs.titre") };
}

/** D3 · Vérification des comptes archiveurs (maquette docs/maquettes/D3.jpg). */
export default function Archiveurs() {
  return <PageArchiveursClient />;
}
