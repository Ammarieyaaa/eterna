import { getRequestConfig } from "next-intl/server";
import { lireLocale } from "@/lib/locale.server";
import { chargerMessages } from "@/lib/messagesI18n";

export default getRequestConfig(async () => {
  const locale = await lireLocale();
  return {
    locale,
    messages: await chargerMessages(locale),
  };
});
