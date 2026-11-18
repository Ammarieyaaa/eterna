import type { Metadata } from "next";
import { PageRetraitClient } from "./PageRetraitClient";

export const metadata: Metadata = { title: "Demander le retrait d'une vidéo" };

/** B11 · Demande de retrait (maquette docs/maquettes/B11.jpg). Ouvert à tous, sans compte. */
export default async function Retrait({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PageRetraitClient sequenceId={id} />;
}
