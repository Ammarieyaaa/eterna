import type fr from "../messages/fr.json";
import type { Locale } from "@/lib/i18n";

/**
 * Typage des traductions (PX-02b) : chaque `t("…")` est vérifié contre messages/fr.json.
 * Une clé mal écrite ou absente est une erreur de compilation, pas un texte cassé à l'écran.
 * L'anglais et l'arabe ont les mêmes clés (test `src/app/i18n.test.ts`).
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof fr;
  }
}
