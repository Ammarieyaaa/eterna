import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageSousTitresClient } from "./PageSousTitresClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("verifier_sous_titres.titre") };
}

/** C7 · Corriger les sous-titres (maquette docs/maquettes/C7.jpg). Réservé au rôle archiveur (layout). */
export default async function SousTitres({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageSousTitresClient archiveId={id} />;
}
