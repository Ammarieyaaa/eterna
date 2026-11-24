import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageDroitsClient } from "./PageDroitsClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("verifier_droits.titre") };
}

/** C8 · Droits et accords (maquette docs/maquettes/C8.jpg). Réservé au rôle archiveur (layout). */
export default async function Droits({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageDroitsClient archiveId={id} />;
}
