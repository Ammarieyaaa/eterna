import type { Metadata } from "next";
import { PageEducationClient } from "./PageEducationClient";

export const metadata: Metadata = { title: "Demandes de licence éducation" };

/** D2 · Demandes de licence éducation (maquette docs/maquettes/D2.jpg). Réservé à l'équipe (layout admin). */
export default function Education() {
  return <PageEducationClient />;
}
