import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PagePrixClient } from "./PagePrixClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("verifier_prix.titre") };
}

/** C9 · Valider les prix (maquette docs/maquettes/C9.jpg). Réservé au rôle archiveur (layout). */
export default async function Prix({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PagePrixClient archiveId={id} />;
}
