import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PiedDePage } from "@/components/PiedDePage";

describe("PiedDePage", () => {
  it("symbole seul vers l'accueil, puis Conditions d'utilisation, Confidentialité, Vérifier un document, Crédits, Nous écrire, puis © 2026 Eterna", () => {
    render(<PiedDePage />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    const liens = screen.getAllByRole("link").filter((lien) => lien.textContent);
    expect(liens.map((lien) => [lien.textContent, lien.getAttribute("href")])).toEqual([
      ["Conditions d'utilisation", "/conditions"],
      ["Confidentialité", "/confidentialite"],
      ["Vérifier un document", "/verifier"],
      ["Crédits", "/credits"],
      ["Nous écrire", "/contact"],
    ]);
    expect(screen.getByText("© 2026 Eterna")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Eterna, accueil" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("eterna")).not.toBeInTheDocument();
  });
});
