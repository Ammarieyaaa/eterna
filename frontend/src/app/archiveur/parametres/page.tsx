import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageParametresArchiveurClient } from "./PageParametresArchiveurClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("parametres_archiveur.titre") };
}

/** C13 · Paramètres de l'archiveur (maquette docs/maquettes/C13.jpg). Le rôle est vérifié par le layout. */
export default function ParametresArchiveur() {
  return <PageParametresArchiveurClient />;
}
