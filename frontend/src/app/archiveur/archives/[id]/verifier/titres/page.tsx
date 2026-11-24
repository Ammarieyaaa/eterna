import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageTitresClient } from "./PageTitresClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("verifier_titres.titre") };
}

/** C6 · Titres et descriptions (maquette docs/maquettes/C6.jpg). Réservé au rôle archiveur (layout). */
export default async function Titres({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageTitresClient archiveId={id} />;
}
