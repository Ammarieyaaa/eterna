import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TableauDeBordClient } from "./TableauDeBordClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("tableau_archiveur.titre") };
}

/** C1 · Tableau de bord de l'archiveur (maquette docs/maquettes/C1.jpg). Réservé au rôle archiveur (layout). */
export default function TableauDeBordArchiveur() {
  return <TableauDeBordClient />;
}
