import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PagePreparationClient } from "./PagePreparationClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("preparation.titre") };
}

/** C4 · Préparation par l'IA (maquette docs/maquettes/C4.jpg). Réservé au rôle archiveur (layout). */
export default async function Preparation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PagePreparationClient archiveId={id} />;
}
