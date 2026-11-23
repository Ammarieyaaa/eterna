/** Page « Crédits et licences » : l'attribution est affichée, pas seulement dans le dépôt. */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Credits from "@/app/(site)/credits/page";
import genere from "@/lib/credits.genere.json";

describe("Crédits et licences", () => {
  it("crédite modèles, jeux de données et chaque article de Wikipédia à sa révision", () => {
    render(<Credits />);
    expect(screen.getByRole("heading", { level: 1, name: "Crédits et licences" })).toBeInTheDocument();
    for (const nom of ["LinTO ASR tunisien 0.1", "TunSwitch", "FLORES-200", "FFmpeg"]) {
      expect(screen.getByRole("link", { name: nom })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute("rel", expect.stringContaining("license"));
    for (const article of genere.articles) {
      expect(screen.getByRole("link", { name: article.titre })).toHaveAttribute("href", article.url);
    }
  });
});
