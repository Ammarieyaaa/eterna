import type { Metadata } from "next";
import { Suspense } from "react";
import { PageMonEspaceClient } from "./PageMonEspaceClient";

export const metadata: Metadata = { title: "Mon espace" };

/** B8 · Mon espace du créateur. Connexion vérifiée par le layout. */
export default function MonEspace() {
  // La rubrique ouverte vient de l'adresse (?onglet=) : useSearchParams demande un Suspense.
  return (
    <Suspense fallback={null}>
      <PageMonEspaceClient />
    </Suspense>
  );
}
