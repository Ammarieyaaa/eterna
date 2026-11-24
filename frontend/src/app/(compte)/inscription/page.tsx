import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageInscriptionClient } from "./PageInscriptionClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("inscription.titre"), description: t("inscription.description") };
}

/** Squelette de chargement en blocs gris. */
function ChargementInscription() {
  return (
    <div className="mx-auto w-full max-w-[520px] px-6 py-12 sm:py-16">
      <div className="flex flex-col gap-2">
        <div className="h-10 w-52 animate-pulse rounded-lg bg-sureleve" />
        <div className="h-5 w-80 animate-pulse rounded bg-surface" />
      </div>
      <div className="mt-8 flex flex-col gap-2">
        <div className="h-4 w-28 animate-pulse rounded bg-surface" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-20 animate-pulse rounded-xl bg-surface" />
          <div className="h-20 animate-pulse rounded-xl bg-surface" />
        </div>
      </div>
      <div className="mt-6 flex flex-col gap-5">
        <div className="h-16 w-full animate-pulse rounded-lg bg-surface" />
        <div className="h-16 w-full animate-pulse rounded-lg bg-surface" />
        <div className="h-16 w-full animate-pulse rounded-lg bg-surface" />
        <div className="h-32 w-full animate-pulse rounded-xl bg-surface" />
        <div className="h-12 w-full animate-pulse rounded-full bg-sureleve" />
      </div>
    </div>
  );
}

export default function PageInscription() {
  return (
    <Suspense fallback={<ChargementInscription />}>
      <PageInscriptionClient />
    </Suspense>
  );
}
