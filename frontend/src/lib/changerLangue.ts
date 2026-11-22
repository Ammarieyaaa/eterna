"use server";

import { cookies } from "next/headers";
import { NOM_COOKIE_LANGUE, normaliserLocale, type Locale } from "@/lib/i18n";

/**
 * Server Action — change la langue de l'interface et recharge la page.
 * Le cookie est en HttpOnly=false pour que le JS client puisse le lire
 * si besoin, mais n'est pas accessible pour des raisons de sécurité :
 * il ne contient que "fr", "ar" ou "en".
 */
export async function changerLangue(locale: Locale): Promise<void> {
  const valide = normaliserLocale(locale);
  const jar = await cookies();
  jar.set(NOM_COOKIE_LANGUE, valide, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 an
    sameSite: "lax",
    httpOnly: false,
  });
}
