import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageSequencesClient } from "./PageSequencesClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("verifier_sequences.titre") };
}

/** C5 · Vérifier les séquences (maquette docs/maquettes/C5.jpg). Réservé au rôle archiveur (layout). */
export default async function Sequences({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageSequencesClient archiveId={id} />;
}
