import type { Metadata } from "next";
import { PageSequencesClient } from "./PageSequencesClient";

export const metadata: Metadata = { title: "Vérifier les séquences" };

/** C5 · Vérifier les séquences (maquette docs/maquettes/C5.jpg). Réservé au rôle archiveur (layout). */
export default async function Sequences({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageSequencesClient archiveId={id} />;
}
