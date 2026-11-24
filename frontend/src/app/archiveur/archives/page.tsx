import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageMesArchivesClient, SqueletteMesArchives } from "./PageMesArchivesClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("mes_archives.titre"), description: t("mes_archives.description") };
}

/**
 * Page C2 : Liste des archives déposées de l'archiveur.
 * Affiche l'état (en préparation, à vérifier, publiée, bloquée),
 * la durée, la date de dépôt, les licences et les revenus.
 */
export default function PageMesArchives() {
  return (
    <Suspense fallback={<SqueletteMesArchives />}>
      <PageMesArchivesClient />
    </Suspense>
  );
}
