import { describe, expect, it } from "vitest";
import { MENTIONS } from "./transparence";

describe("MENTIONS", () => {
  it("dit ce qui vient de l'IA, et ce qui n'en vient pas", () => {
    expect(MENTIONS.sousTitres).toBe("Les sous-titres sont générés par l'IA : elle peut se tromper.");
    // Restauration et prix ne sont pas de l'IA : jamais présentés comme tels.
    expect(MENTIONS.restauration).toMatch(/sans IA générative/);
    expect(MENTIONS.restauration).toMatch(/rien n'est généré/);
    expect(MENTIONS.decoupage).toMatch(/peut tomber au mauvais endroit/);
    expect(MENTIONS.prix).toMatch(/pas par une IA/);
  });
});
