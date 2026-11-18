import type { Metadata } from "next";
import { PageDroitsClient } from "./PageDroitsClient";

export const metadata: Metadata = { title: "Confirmer les droits et les accords" };

/** C8 · Droits et accords (maquette docs/maquettes/C8.jpg). Réservé au rôle archiveur (layout). */
export default async function Droits({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageDroitsClient archiveId={id} />;
}
