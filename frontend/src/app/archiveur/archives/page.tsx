import type { Metadata } from "next";
import { Suspense } from "react";

import { PageMesArchivesClient, SqueletteMesArchives } from "./PageMesArchivesClient";

export const metadata: Metadata = {
  title: "Mes archives · Espace archiveur · Eterna",
  description: "Retrouvez la liste complète de vos archives déposées et leur état.",
};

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
