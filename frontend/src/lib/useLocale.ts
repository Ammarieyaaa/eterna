/**
 * Langue active et changement de langue, côté client.
 *
 * La langue vient de next-intl, donc du serveur : le premier rendu est le même des deux
 * côtés (l'ancienne lecture du cookie dans le navigateur affichait « Français » au premier
 * rendu d'une page arabe, puis corrigeait).
 */
"use client";

import { useLocale as useLocaleIntl } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { changerLangue } from "@/lib/changerLangue";
import { normaliserLocale, type Locale } from "@/lib/i18n";

export function useLocale() {
  const locale = normaliserLocale(useLocaleIntl());
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  const changer = useCallback(
    (nouvelle: Locale) => {
      startTransition(async () => {
        await changerLangue(nouvelle);
        router.refresh();
      });
    },
    [router],
  );

  return { locale, changer, pending };
}
