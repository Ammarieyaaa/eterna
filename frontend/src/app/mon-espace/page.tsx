import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageMonEspaceClient } from "./PageMonEspaceClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("mon_espace.titre") };
}

/** B8 · Mon espace du créateur. Connexion vérifiée par le layout. */
export default function MonEspace() {
  // La rubrique ouverte vient de l'adresse (?onglet=) : useSearchParams demande un Suspense.
  return (
    <Suspense fallback={null}>
      <PageMonEspaceClient />
    </Suspense>
  );
}
