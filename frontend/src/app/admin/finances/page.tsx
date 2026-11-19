import type { Metadata } from "next";
import { PageFinancesClient } from "./PageFinancesClient";

export const metadata: Metadata = { title: "Finances · Équipe Eterna" };

/** D5 · Finances : parts 70/30, virements, remboursements (maquette docs/maquettes/D5.jpg). */
export default function Finances() {
  return <PageFinancesClient />;
}
