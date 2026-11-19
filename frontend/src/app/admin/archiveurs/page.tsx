import type { Metadata } from "next";
import { PageArchiveursClient } from "./PageArchiveursClient";

export const metadata: Metadata = { title: "Nouveaux archiveurs · Équipe Eterna" };

/** D3 · Vérification des comptes archiveurs (maquette docs/maquettes/D3.jpg). */
export default function Archiveurs() {
  return <PageArchiveursClient />;
}
