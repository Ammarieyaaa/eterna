import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import fr from "../../messages/fr.json";

afterEach(() => cleanup());

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (section?: string) => {
      return (cle: string, params?: Record<string, string | number>) => {
        const sec = section ? (fr as unknown as Record<string, Record<string, string>>)[section] : (fr as unknown as Record<string, unknown>);
        let val = (sec as Record<string, string>)?.[cle] ?? cle;
        if (params && typeof val === "string") {
          for (const [k, v] of Object.entries(params)) {
            val = val.replaceAll(`{${k}}`, String(v));
          }
        }
        return val;
      };
    },
  };
});

// SelecteurLangue utilise useRouter (via useLocale) : on le remplace par un composant vide
// pour les tests qui ne testent pas le sélecteur de langue lui-même.
vi.mock("@/components/SelecteurLangue", () => ({
  SelecteurLangue: () => null,
}));
