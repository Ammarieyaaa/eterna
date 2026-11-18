import { Suspense } from "react";
import type { Metadata } from "next";
import { PageConnexionClient } from "./PageConnexionClient";

export const metadata: Metadata = {
  title: "Connexion",
  description:
    "Se connecter à Eterna pour chercher, acheter ou déposer des archives.",
};

/** Squelette de chargement en blocs gris (état de chargement). */
function ChargementConnexion() {
  return (
    <div className="mx-auto w-full max-w-[480px] px-6 py-12 sm:py-16">
      <div className="flex flex-col gap-2">
        <div className="h-10 w-44 animate-pulse rounded-lg bg-sureleve" />
        <div className="h-5 w-72 animate-pulse rounded bg-surface" />
      </div>
      <div className="mt-8 flex flex-col gap-3">
        <div className="h-12 w-full animate-pulse rounded-lg bg-surface" />
        <div className="h-12 w-full animate-pulse rounded-lg bg-surface" />
      </div>
      <div className="my-6 h-px w-full bg-bordure" />
      <div className="flex flex-col gap-5">
        <div className="h-16 w-full animate-pulse rounded-lg bg-surface" />
        <div className="h-16 w-full animate-pulse rounded-lg bg-surface" />
        <div className="h-12 w-full animate-pulse rounded-full bg-sureleve" />
      </div>
    </div>
  );
}

export default function Connexion() {
  return (
    <Suspense fallback={<ChargementConnexion />}>
      <PageConnexionClient />
    </Suspense>
  );
}
