import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useMentions } from "./transparence";

describe("mentions de transparence", () => {
  it("dit ce qui vient de l'IA, et ce qui n'en vient pas", () => {
    const mentions = renderHook(() => useMentions()).result.current;
    expect(mentions.sousTitres).toBe("Les sous-titres sont générés par l'IA : elle peut se tromper.");
    // Restauration et prix ne sont pas de l'IA : jamais présentés comme tels.
    expect(mentions.restauration).toMatch(/sans IA générative/);
    expect(mentions.restauration).toMatch(/rien n'est généré/);
    expect(mentions.decoupage).toMatch(/peut tomber au mauvais endroit/);
    expect(mentions.prix).toMatch(/pas par une IA/);
  });
});
