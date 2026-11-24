import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { afterEach, vi } from "vitest";
import fr from "../../messages/fr.json";

afterEach(() => cleanup());

// Les composants lisent leurs textes dans messages/fr.json, avec le vrai traducteur de
// next-intl (clés imbriquées, pluriels, variables) : une clé absente fait échouer le test.
// Un traducteur par espace, gardé d'un rendu à l'autre comme dans next-intl : sinon les
// effets qui dépendent de `t` se relanceraient à chaque rendu.
const traducteurs = new Map<string, ReturnType<typeof createTranslator>>();
const traduire = (namespace?: string) => {
  const cle = namespace ?? "";
  let t = traducteurs.get(cle);
  if (!t) {
    t = createTranslator({
      locale: "fr",
      messages: fr,
      namespace: namespace as never,
      onError: (erreur) => {
        throw erreur;
      },
    });
    traducteurs.set(cle, t);
  }
  return t;
};

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>();
  return {
    ...actual,
    useTranslations: (namespace?: string) => traduire(namespace),
    useLocale: () => "fr",
  };
});

vi.mock("next-intl/server", async () => ({
  getTranslations: async (options?: string | { namespace?: string }) =>
    traduire(typeof options === "string" ? options : options?.namespace),
  getLocale: async () => "fr",
}));

// SelecteurLangue utilise useRouter (via useLocale) : on le remplace par un composant vide
// pour les tests qui ne testent pas le sélecteur de langue lui-même.
vi.mock("@/components/SelecteurLangue", () => ({
  SelecteurLangue: () => null,
}));
