import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageInscriptionGoogleClient } from "./PageInscriptionGoogleClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("inscription_google.titre"), description: t("inscription_google.description") };
}

/** Après « Continuer avec Google », pour une adresse qui n'a pas encore de compte. */
export default function PageInscriptionGoogle() {
  return (
    <Suspense fallback={null}>
      <PageInscriptionGoogleClient />
    </Suspense>
  );
}
