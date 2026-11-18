import type { Metadata } from "next";
import { PageSignerClient } from "./PageSignerClient";

export const metadata: Metadata = { title: "Signer et publier" };

/** C10 · Signer et publier (maquette docs/maquettes/C10.jpg). Réservé au rôle archiveur (layout). */
export default async function Signer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageSignerClient archiveId={id} />;
}
