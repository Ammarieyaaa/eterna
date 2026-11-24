"use client";

import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { CorpsDocument, DateMiseAJour } from "@/components/DocumentLegal";

/** Onglets des conditions (lit et met à jour le paramètre ?onglet=). */
function BlocConditions() {
  const searchParams = useSearchParams();
  const router = useRouter();

  function surChangementOnglet(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("onglet", id);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  return (
    <CorpsDocument
      document="conditions"
      onglet={searchParams.get("onglet") ?? undefined}
      onChangementOnglet={surChangementOnglet}
    />
  );
}

/**
 * Page /conditions : la version complète, pour un lien direct ou un nouvel onglet.
 * Dans le site, les liens ouvrent le même texte dans une fenêtre (LienDocument).
 * La confidentialité est un document séparé : /confidentialite.
 */
export function PageConditionsClient() {
  const t = useTranslations("documents_legaux");
  return (
    <div className="mx-auto max-w-[860px] px-6 py-16 lg:px-8">
      <header className="mb-10">
        <h1 className="text-h1 font-semibold text-encre">{t("titres.conditions")}</h1>
        <div className="mt-2">
          <DateMiseAJour />
        </div>
      </header>
      {/* useSearchParams demande un Suspense (Next.js 15) ; le texte est local, l'attente est nulle. */}
      <Suspense fallback={null}>
        <BlocConditions />
      </Suspense>
    </div>
  );
}
