import type { Metadata } from "next";
import { PageSignalementsClient } from "./PageSignalementsClient";

export const metadata: Metadata = { title: "Signalements et demandes de retrait" };

/** D4 · Signalements et demandes de retrait (maquette docs/maquettes/D4.jpg). Réservé à l'équipe (layout admin). */
export default function Signalements() {
  return <PageSignalementsClient />;
}
