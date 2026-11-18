import type { Metadata } from "next";
import { PagePublieeClient } from "./PagePublieeClient";

export const metadata: Metadata = { title: "Archive publiée" };

/** C11 · Archive publiée (maquette docs/maquettes/C11.jpg). Réservé au rôle archiveur (layout). */
export default async function Publiee({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PagePublieeClient archiveId={id} />;
}
