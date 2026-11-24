import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageSignalementsClient } from "./PageSignalementsClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("admin_signalements.titre") };
}

/** D4 · Signalements et demandes de retrait (maquette docs/maquettes/D4.jpg). Réservé à l'équipe (layout admin). */
export default function Signalements() {
  return <PageSignalementsClient />;
}
