import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageVerifierClient } from "./PageVerifierClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("verifier.titre"), description: t("verifier.description") };
}

/** P-15 · Vérification publique d'un PDF émis par Eterna. */
export default function Verifier() {
  return (
    <Suspense fallback={null}>
      <PageVerifierClient />
    </Suspense>
  );
}
