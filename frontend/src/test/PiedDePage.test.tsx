import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PiedDePage } from "@/components/PiedDePage";

describe("PiedDePage", () => {
  it("suit la maquette : © 2026 Eterna, Conditions d'utilisation, Confidentialité, Nous écrire", () => {
    render(<PiedDePage />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    const liens = screen.getAllByRole("link").filter((lien) => lien.textContent);
    expect(liens.map((lien) => [lien.textContent, lien.getAttribute("href")])).toEqual([
      ["Conditions d'utilisation", "/conditions"],
      ["Confidentialité", "/conditions?onglet=confidentialite"],
      ["Nous écrire", "/contact"],
    ]);
    expect(screen.getByText("© 2026 Eterna")).toBeInTheDocument();
  });
});
