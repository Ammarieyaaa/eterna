import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageDeposerClient } from "./PageDeposerClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("deposer.titre") };
}

/** C3 · Déposer une archive (maquette docs/maquettes/C3.jpg). Réservé au rôle archiveur (layout). */
export default function Deposer() {
  return <PageDeposerClient />;
}
