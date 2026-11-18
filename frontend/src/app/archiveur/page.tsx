import type { Metadata } from "next";
import { TableauDeBordClient } from "./TableauDeBordClient";

export const metadata: Metadata = { title: "Tableau de bord" };

/** C1 · Tableau de bord de l'archiveur (maquette docs/maquettes/C1.jpg). Réservé au rôle archiveur (layout). */
export default function TableauDeBordArchiveur() {
  return <TableauDeBordClient />;
}
