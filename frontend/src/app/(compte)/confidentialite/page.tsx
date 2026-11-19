import type { Metadata } from "next";
import { CorpsDocument, DateMiseAJour } from "@/components/DocumentLegal";

export const metadata: Metadata = { title: "Confidentialité" };

/**
 * Page /confidentialite : la version complète, pour un lien direct ou un nouvel onglet.
 * Dans le site, les liens ouvrent le même texte dans une fenêtre (LienDocument).
 */
export default function PageConfidentialite() {
  return (
    <div className="mx-auto max-w-[860px] px-6 py-16 lg:px-8">
      <header className="mb-10">
        <h1 className="text-h1 font-semibold text-encre">Confidentialité</h1>
        <div className="mt-2">
          <DateMiseAJour />
        </div>
      </header>
      <CorpsDocument document="confidentialite" />
    </div>
  );
}
