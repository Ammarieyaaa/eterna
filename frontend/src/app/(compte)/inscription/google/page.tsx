import type { Metadata } from "next";
import { Suspense } from "react";
import { PageInscriptionGoogleClient } from "./PageInscriptionGoogleClient";

export const metadata: Metadata = {
  title: "Compléter votre inscription",
  description: "Terminer l'inscription sur Eterna après « Continuer avec Google ».",
};

/** Après « Continuer avec Google », pour une adresse qui n'a pas encore de compte. */
export default function PageInscriptionGoogle() {
  return (
    <Suspense fallback={null}>
      <PageInscriptionGoogleClient />
    </Suspense>
  );
}
