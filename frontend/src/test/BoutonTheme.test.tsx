import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { BoutonTheme } from "@/components/BoutonTheme";
import { CLE_THEME, SCRIPT_THEME } from "@/lib/theme";

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

describe("Mode clair / sombre", () => {
  it("clair par défaut ; le bouton passe en sombre puis revient en clair, et retient le choix", async () => {
    const u = userEvent.setup();
    render(<BoutonTheme />);
    const bouton = screen.getByRole("button", { name: "Mode sombre" });
    expect(bouton).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.theme).toBeUndefined();

    await u.click(bouton);
    expect(bouton).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.theme).toBe("sombre");
    expect(localStorage.getItem(CLE_THEME)).toBe("sombre");

    await u.click(bouton);
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem(CLE_THEME)).toBe("clair");
  });

  it("le script d'en-tête applique le mode sombre retenu avant l'affichage", () => {
    localStorage.setItem(CLE_THEME, "sombre");
    new Function(SCRIPT_THEME)();
    expect(document.documentElement.dataset.theme).toBe("sombre");
  });

  it("le bouton reprend l'état déjà posé par le script", () => {
    document.documentElement.dataset.theme = "sombre";
    render(<BoutonTheme />);
    expect(screen.getByRole("button", { name: "Mode sombre" })).toHaveAttribute("aria-pressed", "true");
  });
});
