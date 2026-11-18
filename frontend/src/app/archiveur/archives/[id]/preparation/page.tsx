import type { Metadata } from "next";
import { PagePreparationClient } from "./PagePreparationClient";

export const metadata: Metadata = { title: "Préparation de l'archive" };

/** C4 · Préparation par l'IA (maquette docs/maquettes/C4.jpg). Réservé au rôle archiveur (layout). */
export default async function Preparation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PagePreparationClient archiveId={id} />;
}
