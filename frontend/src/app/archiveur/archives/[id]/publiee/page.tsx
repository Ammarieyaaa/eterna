import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PagePublieeClient } from "./PagePublieeClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("archive_publiee.titre") };
}

/** C11 · Archive publiée (maquette docs/maquettes/C11.jpg). Réservé au rôle archiveur (layout). */
export default async function Publiee({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PagePublieeClient archiveId={id} />;
}
