"use server";

import { cookies } from "next/headers";
import { NOM_COOKIE_LANGUE, normaliserLocale, type Locale } from "@/lib/i18n";

/**
 * Server Action : enregistre la langue de l'interface dans un cookie d'un an.
 * La valeur est toujours une langue connue (« fr », « ar » ou « en ») : rien d'autre
 * n'est écrit, même si on lui envoie autre chose.
 */
export async function changerLangue(locale: Locale): Promise<void> {
  const jar = await cookies();
  jar.set(NOM_COOKIE_LANGUE, normaliserLocale(locale), {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    httpOnly: false,
  });
}
