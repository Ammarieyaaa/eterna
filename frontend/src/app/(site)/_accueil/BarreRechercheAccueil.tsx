"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ChampRecherche } from "@/components/ChampRecherche";
import { EXEMPLES_ACCUEIL } from "@/lib/recherche";

/** Délai entre deux phrases d'exemple dans la barre (B1). */
export const DELAI_EXEMPLE_MS = 3000;

/** Vrai si l'utilisateur a demandé moins de mouvement dans son système. */
function moinsDeMouvement(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * Grande barre de recherche de l'accueil : la phrase d'exemple change toutes les 3 s,
 * sauf si l'utilisateur a demandé moins de mouvement.
 */
export function BarreRechercheAccueil({ className }: { className?: string }) {
  const t = useTranslations("listes.exemples");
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
      <ChampRecherche placeholder={t(EXEMPLES_ACCUEIL[indice]!)} bouton="rec" />
    </div>
  );
}
