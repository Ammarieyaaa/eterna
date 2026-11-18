import type { Metadata } from "next";
import { PagePrixClient } from "./PagePrixClient";

export const metadata: Metadata = { title: "Valider les prix" };

/** C9 · Valider les prix (maquette docs/maquettes/C9.jpg). Réservé au rôle archiveur (layout). */
export default async function Prix({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PagePrixClient archiveId={id} />;
}
