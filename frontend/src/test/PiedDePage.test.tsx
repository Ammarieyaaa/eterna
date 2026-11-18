import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PiedDePage } from "@/components/PiedDePage";

describe("PiedDePage", () => {
  it("ne contient aucune navigation, seulement les pages d'information", () => {
    render(<PiedDePage />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link").map((lien) => lien.textContent)).toEqual([
      "Charte éthique",
      "Consentement",
      "Mentions légales",
      "Contact",
    ]);
    expect(screen.getByText(/© 2026 Eterna/)).toBeInTheDocument();
  });
});
