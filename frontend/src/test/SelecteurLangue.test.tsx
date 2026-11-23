/** PX-02b · Sélecteur de langue : trois langues, chacune dans sa langue, au clavier. */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.unmock("@/components/SelecteurLangue");
const changer = vi.fn();
vi.mock("@/lib/useLocale", () => ({ useLocale: () => ({ locale: "fr", changer, pending: false }) }));

const { SelecteurLangue } = await import("@/components/SelecteurLangue");

describe("SelecteurLangue", () => {
  it("annonce la langue active et propose français, arabe et anglais", async () => {
    const user = userEvent.setup();
    render(<SelecteurLangue />);
    const bouton = screen.getByRole("button", { name: "Langue de l'interface : Français" });
    expect(bouton).toHaveAttribute("aria-expanded", "false");

    await user.click(bouton);
    expect(bouton).toHaveAttribute("aria-expanded", "true");
    const liste = screen.getByRole("list", { name: "Choisir la langue" });
    const choix = [...liste.querySelectorAll("button")];
    expect(choix.map((b) => [b.textContent, b.getAttribute("lang"), b.getAttribute("dir")])).toEqual([
      ["Français", "fr", "ltr"],
      ["العربية", "ar", "rtl"],
      ["English", "en", "ltr"],
    ]);
    expect(choix[0]).toHaveAttribute("aria-current", "true");
  });

  it("choisir l'arabe change la langue et rend le focus au bouton", async () => {
    const user = userEvent.setup();
    render(<SelecteurLangue />);
    const bouton = screen.getByRole("button", { name: /Langue de l'interface/ });
    await user.click(bouton);
    await user.click(screen.getByRole("button", { name: "العربية" }));
    expect(changer).toHaveBeenCalledWith("ar");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(bouton).toHaveFocus();
  });

  it("Échap ferme la liste sans rien changer", async () => {
    const user = userEvent.setup();
    changer.mockClear();
    render(<SelecteurLangue />);
    await user.click(screen.getByRole("button", { name: /Langue de l'interface/ }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(changer).not.toHaveBeenCalled();
  });
});
