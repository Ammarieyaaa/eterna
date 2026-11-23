/**
 * Charge les messages d'interface pour une locale donnée.
 * Utilisé par le layout racine pour fournir les traductions via next-intl.
 */
import type { Locale } from "./i18n";
import type { AbstractIntlMessages } from "next-intl";

export async function chargerMessages(locale: Locale): Promise<AbstractIntlMessages> {
  // Import dynamique : seul le fichier de la locale active est chargé.
  const messages = (await import(`../../messages/${locale}.json`)) as {
    default: AbstractIntlMessages;
  };
  return messages.default;
}
