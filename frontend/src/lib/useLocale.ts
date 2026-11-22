/**
 * Hook côté client pour lire/écrire la locale depuis le cookie.
 * Utilisé par le sélecteur de langue dans l'en-tête.
 */
"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changerLangue } from "@/lib/changerLangue";
import { normaliserLocale, type Locale } from "@/lib/i18n";

/** Lit le cookie de langue dans le navigateur. */
function lireLocaleCookie(): Locale {
  if (typeof document === "undefined") return "fr";
  const valeur = document.cookie
    .split(";")
    .find((c) => c.trim().startsWith("eterna-langue="))
    ?.split("=")[1]
    ?.trim();
  return normaliserLocale(valeur);
}

export function useLocale() {
  const [locale, setLocale] = useState<Locale>(lireLocaleCookie);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const changer = useCallback(
    (nouvelleLocale: Locale) => {
      startTransition(async () => {
        await changerLangue(nouvelleLocale);
        setLocale(nouvelleLocale);
        router.refresh();
      });
    },
    [router],
  );

  return { locale, changer, pending };
}
