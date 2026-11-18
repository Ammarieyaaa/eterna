import type { Metadata } from "next";
import { lireSession } from "@/lib/session";
import { FicheSequenceClient } from "./FicheSequenceClient";

export const metadata: Metadata = { title: "Séquence" };

/** B3 · Fiche séquence. */
export default async function Sequence({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  return <FicheSequenceClient id={id} connecte={utilisateur !== null} />;
}
