import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CorpsDocument, DateMiseAJour } from "@/components/DocumentLegal";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("confidentialite.titre") };
}

/**
 * Page /confidentialite : la version complète, pour un lien direct ou un nouvel onglet.
 * Dans le site, les liens ouvrent le même texte dans une fenêtre (LienDocument).
 */
export default async function PageConfidentialite() {
  const t = await getTranslations("documents_legaux");
  return (
    <div className="mx-auto max-w-[860px] px-6 py-16 lg:px-8">
      <header className="mb-10">
        <h1 className="text-h1 font-semibold text-encre">{t("titres.confidentialite")}</h1>
        <div className="mt-2">
          <DateMiseAJour />
        </div>
      </header>
      <CorpsDocument document="confidentialite" />
    </div>
  );
}
