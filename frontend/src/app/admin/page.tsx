import type { Metadata } from "next";
import { PageTableauAdminClient } from "./PageTableauAdminClient";

export const metadata: Metadata = { title: "Tableau de bord · Équipe Eterna" };

/** D1 · Tableau de bord de l'équipe Eterna (maquette docs/maquettes/D1.jpg). */
export default function TableauDeBordAdmin() {
  return <PageTableauAdminClient />;
}
