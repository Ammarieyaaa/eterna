import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageRetraitClient } from "./PageRetraitClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("retrait.titre") };
}

/** B11 · Demande de retrait (maquette docs/maquettes/B11.jpg). Ouvert à tous, sans compte. */
export default async function Retrait({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageRetraitClient sequenceId={id} />;
}
