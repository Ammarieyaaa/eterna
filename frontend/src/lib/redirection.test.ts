import { describe, expect, it } from "vitest";
import { suiteInterne } from "./redirection";

describe("suiteInterne (?suite= après la connexion)", () => {
  it("garde un chemin du site, avec sa requête", () => {
    expect(suiteInterne("/archiveur/archives?statut=a_verifier")).toBe("/archiveur/archives?statut=a_verifier");
    expect(suiteInterne("/sequences/42#licence")).toBe("/sequences/42#licence");
  });

  it("refuse toute destination hors du site", () => {
    for (const piege of [
      "//site-pirate.example",
      "/\\site-pirate.example",
      "/\t/site-pirate.example",
      "/\n/site-pirate.example",
      "https://site-pirate.example",
      "javascript:alert(1)",
      "",
      null,
    ]) {
      expect(suiteInterne(piege)).toBeNull();
    }
  });
});
