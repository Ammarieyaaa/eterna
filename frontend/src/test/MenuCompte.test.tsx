import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MenuCompte } from "@/components/MenuCompte";

vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const nadia = { id: "1", nom: "Nadia Benali", courriel: "nadia@exemple.com", role: "createur" as const };

describe("MenuCompte", () => {
  it("est fermé au départ", () => {
    render(<MenuCompte utilisateur={nadia} />);
    const bouton = screen.getByRole("button", { name: /mon espace/i });
    expect(bouton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("s'ouvre et propose les 5 entrées dans l'ordre", async () => {
    const utilisateur = userEvent.setup();
    render(<MenuCompte utilisateur={nadia} />);
    await utilisateur.click(screen.getByRole("button", { name: /mon espace/i }));

    expect(screen.getByRole("button", { name: /mon espace/i })).toHaveAttribute("aria-expanded", "true");
    const entrees = screen.getAllByRole("menuitem");
    expect(entrees.map((entree) => entree.textContent)).toEqual([
      "Mon espace",
      "Mes licences",
      "Mes demandes",
      "Paramètres du compte",
      "Se déconnecter",
    ]);
    expect(screen.getByText("nadia@exemple.com")).toBeInTheDocument();
    expect(entrees[0]).toHaveFocus();
  });

  it("se navigue aux flèches et se ferme avec Échap en rendant le focus", async () => {
    const utilisateur = userEvent.setup();
    render(<MenuCompte utilisateur={nadia} />);
    const bouton = screen.getByRole("button", { name: /mon espace/i });
    await utilisateur.click(bouton);
    await utilisateur.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Mes licences" })).toHaveFocus();
    await utilisateur.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Se déconnecter" })).toHaveFocus();
    await utilisateur.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(bouton).toHaveFocus();
  });

  it("se ferme au clic à l'extérieur", async () => {
    const utilisateur = userEvent.setup();
    render(
      <>
        <MenuCompte utilisateur={nadia} />
        <p>Ailleurs</p>
      </>,
    );
    await utilisateur.click(screen.getByRole("button", { name: /mon espace/i }));
    await utilisateur.click(screen.getByText("Ailleurs"));
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
