import type { Metadata } from "next";
import { PageSousTitresClient } from "./PageSousTitresClient";

export const metadata: Metadata = { title: "Corriger les sous-titres" };

/** C7 · Corriger les sous-titres (maquette docs/maquettes/C7.jpg). Réservé au rôle archiveur (layout). */
export default async function SousTitres({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageSousTitresClient archiveId={id} />;
}
