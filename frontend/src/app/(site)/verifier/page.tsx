import type { Metadata } from "next";
import { Suspense } from "react";
import { PageVerifierClient } from "./PageVerifierClient";

export const metadata: Metadata = {
  title: "Vérifier un document",
  description: "Contrôler qu'une fiche culturelle a bien été émise par Eterna.",
};

/** P-15 · Vérification publique d'un PDF émis par Eterna. */
export default function Verifier() {
  return (
    <Suspense fallback={null}>
      <PageVerifierClient />
    </Suspense>
  );
}
