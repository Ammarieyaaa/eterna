import type { Metadata } from "next";
import { PageTitresClient } from "./PageTitresClient";

export const metadata: Metadata = { title: "Vérifier les titres et descriptions" };

/** C6 · Titres et descriptions (maquette docs/maquettes/C6.jpg). Réservé au rôle archiveur (layout). */
export default async function Titres({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageTitresClient archiveId={id} />;
}
