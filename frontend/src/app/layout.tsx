import type { Metadata, Viewport } from "next";
// Polices servies par l'application (paquets @fontsource) : aucun appel à Google
// au démarrage, la démo marche même avec un réseau lent ou coupé.
// Interface
import "@fontsource/archivo/latin-400.css";
import "@fontsource/archivo/latin-500.css";
import "@fontsource/archivo/latin-600.css";
// Lieu, année, durée et timecodes
import "@fontsource/archivo-narrow/latin-400.css";
import "@fontsource/archivo-narrow/latin-500.css";
// Paroles des personnes filmées
import "@fontsource/newsreader/latin-400.css";
// Mot « eterna » du logo uniquement (Montserrat SemiBold dans la maquette)
import "@fontsource/montserrat/latin-600.css";
// Écriture arabe (interface en arabe, transcriptions en arabe et en derja) : chargée
// seulement quand une page contient de l'arabe (plage Unicode de la police).
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "../styles/tokens.css";
import { SCRIPT_THEME } from "@/lib/theme";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { lireLocale } from "@/lib/locale.server";
import { chargerMessages } from "@/lib/messagesI18n";
import { estRTL } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { default: "Eterna", template: "%s · Eterna" },
    description: t("description_site"),
  };
}

/** Barre du navigateur (mobile) : le gris pierre du mode clair, mode par défaut. */
export const viewport: Viewport = {
  themeColor: "#e7e6e6",
  colorScheme: "light dark",
};

export default async function RacineLayout({ children }: { children: React.ReactNode }) {
  const locale = await lireLocale();
  const messages = await chargerMessages(locale);
  const dir = estRTL(locale) ? "rtl" : "ltr";
  const t = await getTranslations("meta");

  return (
    // suppressHydrationWarning : SCRIPT_THEME peut poser data-theme avant React (mode sombre retenu).
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-screen bg-fond font-sans text-corps text-encre antialiased">
        {/* Premier élément au clavier : aller droit au contenu, sans parcourir l'en-tête. */}
        <a
          href="#contenu"
          className="sr-only z-50 rounded-lg bg-encre px-4 py-3 text-corps font-medium text-inverse focus:not-sr-only focus:fixed focus:top-3 focus:start-3"
        >
          {t("aller_au_contenu")}
        </a>
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
