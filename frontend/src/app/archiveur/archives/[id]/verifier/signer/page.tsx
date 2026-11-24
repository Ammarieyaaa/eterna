import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageSignerClient } from "./PageSignerClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("signer.titre") };
}

/** C10 · Signer et publier (maquette docs/maquettes/C10.jpg). Réservé au rôle archiveur (layout). */
export default async function Signer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageSignerClient archiveId={id} />;
}
