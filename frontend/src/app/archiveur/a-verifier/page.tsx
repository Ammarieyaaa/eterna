import type { Metadata } from "next";
import { PageAVerifierClient } from "./PageAVerifierClient";

export const metadata: Metadata = { title: "À vérifier · Espace archiveur" };

/** Archives préparées par l'IA qui attendent la vérification et la signature de l'archiveur. */
export default function AVerifier() {
  return <PageAVerifierClient />;
}
