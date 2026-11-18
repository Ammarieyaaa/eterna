"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChampRecherche } from "@/components/ChampRecherche";
import { cx } from "@/lib/classes";
import { EXEMPLES_ACCUEIL } from "@/lib/recherche";

/** Délai entre deux phrases d'exemple dans la barre (B1). */
export const DELAI_EXEMPLE_MS = 3000;

/** Vrai si l'utilisateur a demandé moins de mouvement dans son système. */
function moinsDeMouvement(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * Grande barre de recherche de l'accueil : la phrase d'exemple change toutes les 3 s,
 * sauf si l'utilisateur a demandé moins de mouvement. Les exemples sont aussi cliquables.
 */
export function BarreRechercheAccueil({ className }: { className?: string }) {
  const [indice, setIndice] = useState(0);

  useEffect(() => {
    if (moinsDeMouvement()) return;
    const minuteur = window.setInterval(
      () => setIndice((i) => (i + 1) % EXEMPLES_ACCUEIL.length),
      DELAI_EXEMPLE_MS,
    );
    return () => window.clearInterval(minuteur);
  }, []);

  return (
    <div className={className}>
      <ChampRecherche placeholder={EXEMPLES_ACCUEIL[indice]} />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-petit text-secondaire">Essayez :</span>
        {EXEMPLES_ACCUEIL.map((exemple) => (
          <Link
            key={exemple}
            href={`/recherche?${new URLSearchParams({ q: exemple })}`}
            className={cx(
              "rounded-full bg-surface px-3 py-1 text-petit text-encre hover:bg-sureleve",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre",
            )}
          >
            {exemple}
          </Link>
        ))}
      </div>
    </div>
  );
}
