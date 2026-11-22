/**
 * Récupère la locale active côté serveur en lisant le cookie « eterna-langue ».
 * À utiliser dans les Server Components et les layouts.
 */
import "server-only";
import { cookies } from "next/headers";
import { normaliserLocale, NOM_COOKIE_LANGUE, type Locale } from "./i18n";

export async function lireLocale(): Promise<Locale> {
  const jar = await cookies();
  const valeur = jar.get(NOM_COOKIE_LANGUE)?.value;
  return normaliserLocale(valeur);
}
