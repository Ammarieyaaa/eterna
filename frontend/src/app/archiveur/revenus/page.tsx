import type { Metadata } from "next";
import { PageRevenusClient } from "./PageRevenusClient";

export const metadata: Metadata = {
  title: "Revenus · Espace archiveur",
  description: "Suivi des revenus des licences vendues, commission transparente 70 % / 30 %.",
};

/** C12 · Revenus de l'archiveur (maquette docs/maquettes/C12.jpg). */
export default function PageRevenus() {
  return <PageRevenusClient />;
}
