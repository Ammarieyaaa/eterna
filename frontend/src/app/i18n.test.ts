/**
 * PX-02b · Les trois langues du site (français, arabe, anglais) sont complètes et justes.
 *
 * - mêmes clés partout : une phrase ne manque jamais dans une langue ;
 * - chaque message est un format ICU valide, avec les mêmes variables dans les trois
 *   langues (une traduction qui perd « {nombre} » afficherait une phrase fausse) ;
 * - l'arabe est bien écrit en arabe, l'anglais n'est pas un copier-coller du français ;
 * - aucun tiret cadratin, aucune valeur vide.
 */

import { IntlMessageFormat } from "intl-messageformat";
import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { estRTL, LOCALES, normaliserLocale, RTL_LOCALES } from "@/lib/i18n";

type Arbre = { [cle: string]: string | Arbre | Arbre[] | string[] };

/** Chaque texte, sous son chemin pointé (« accueil.etapes.0.titre »). */
function aplatir(arbre: unknown, prefixe = ""): Map<string, string> {
  const sortie = new Map<string, string>();
  if (typeof arbre === "string") {
    sortie.set(prefixe, arbre);
    return sortie;
  }
  for (const [cle, valeur] of Object.entries(arbre as Arbre)) {
    for (const [c, v] of aplatir(valeur, prefixe ? `${prefixe}.${cle}` : cle)) sortie.set(c, v);
  }
  return sortie;
}

/** Les variables d'un message ICU (« {nombre} », « {n, plural, …} »), triées. */
function variables(message: string, locale: string): string[] {
  const noms = new Set<string>();
  const parcourir = (elements: unknown[]) => {
    for (const element of elements as { value?: unknown; options?: Record<string, { value: unknown[] }>; type: number }[]) {
      if (typeof element.value === "string" && element.type !== 0) noms.add(element.value);
      if (element.options) for (const option of Object.values(element.options)) parcourir(option.value);
    }
  };
  parcourir(new IntlMessageFormat(message, locale).getAst());
  return [...noms].sort();
}

const LANGUES = { fr: aplatir(fr), en: aplatir(en), ar: aplatir(ar) };
const ARABE = /[؀-ۿ]/;

/**
 * Textes qui restent les mêmes d'une langue à l'autre : noms propres, marques, sigles.
 * Toute autre entrée identique au français est une traduction oubliée.
 */
const IDENTIQUES_PERMIS =
  /^(Eterna|Google|Microsoft|Flouci|PayPal|e-DINAR|Visa, Mastercard|Wikipédia|CC BY-SA 4\.0|RIB|IBAN|MP4|SRT|PDF|API|OK|HD 1080p|Web 720p|© 2026 Eterna|[a-z]+@[a-z]+\.[a-z]+|[a-z0-9]+(-[a-z0-9]+)+)$/;

/** Mots qui s'écrivent de même en français et en anglais : l'anglais peut les garder. */
const MEMES_EN_ANGLAIS = new Set([
  "Action", "Actions", "Administration", "Archives", "Date", "Description", "Document", "Documents",
  "Finances", "Licence", "Licences", "Notifications", "Organisation", "Question", "Signature",
  "Signatures", "Source {n}", "Sources", "Total", "Transcription", "transcription", "interface",
  "{minutes} min", "{n, plural, one {# archive} other {# archives}}", "Public", "Urgent", "Catalogue",
  "{n, plural, one {# licence} other {# licences}}",
]);

/** Le texte sans ses variables ni ses balises : ce qui reste à traduire. */
function aTraduire(texte: string): string {
  return texte.replace(/\{[^{}]*\}/g, "").replace(/<\/?[a-z_]+>/g, "");
}
const LETTRE = /\p{L}/u;

describe("Langues du site (PX-02b)", () => {
  it("trois langues : français par défaut, arabe de droite à gauche, anglais", () => {
    expect(LOCALES).toEqual(["fr", "ar", "en"]);
    expect([...RTL_LOCALES]).toEqual(["ar"]);
    expect(estRTL("ar")).toBe(true);
    expect(estRTL("fr") || estRTL("en")).toBe(false);
  });

  it("un cookie inconnu ou d'une ancienne langue revient au français", () => {
    for (const valeur of ["derja", "wo", "ht", "", "AR", "<script>", undefined, null]) {
      expect(normaliserLocale(valeur)).toBe("fr");
    }
    expect(normaliserLocale("ar")).toBe("ar");
  });

  it("l'arabe et l'anglais ont exactement les clés du français", () => {
    const cles = [...LANGUES.fr.keys()].sort();
    expect([...LANGUES.en.keys()].sort()).toEqual(cles);
    expect([...LANGUES.ar.keys()].sort()).toEqual(cles);
  });

  it("aucune valeur vide, aucun tiret cadratin", () => {
    for (const [langue, textes] of Object.entries(LANGUES)) {
      for (const [cle, texte] of textes) {
        expect(texte.trim(), `${langue} : ${cle}`).not.toBe("");
        expect(texte, `${langue} : ${cle}`).not.toContain("—");
      }
    }
  });

  it("chaque message est valide et garde les mêmes variables dans les trois langues", () => {
    for (const [cle, texteFr] of LANGUES.fr) {
      const attendues = variables(texteFr, "fr");
      expect(variables(LANGUES.en.get(cle)!, "en"), `en : ${cle}`).toEqual(attendues);
      expect(variables(LANGUES.ar.get(cle)!, "ar"), `ar : ${cle}`).toEqual(attendues);
    }
  });

  it("l'arabe est écrit en arabe", () => {
    const sansArabe = [...LANGUES.ar].filter(
      ([, texte]) => !ARABE.test(texte) && LETTRE.test(aTraduire(texte)) && !IDENTIQUES_PERMIS.test(texte),
    );
    expect(sansArabe.map(([cle]) => cle)).toEqual([]);
  });

  it("l'anglais n'est pas un copier-coller du français", () => {
    const copies = [...LANGUES.en].filter(
      ([cle, texte]) =>
        texte === LANGUES.fr.get(cle) && LETTRE.test(aTraduire(texte)) && !IDENTIQUES_PERMIS.test(texte) && !MEMES_EN_ANGLAIS.has(texte),
    );
    expect(copies.map(([cle]) => cle)).toEqual([]);
  });
});
