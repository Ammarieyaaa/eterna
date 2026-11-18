import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EnTeteArchiveur } from "@/components/EnTeteArchiveur";
import { NavigationArchiveur } from "@/components/NavigationArchiveur";
import { seDeconnecter } from "@/components/deconnexion";

vi.mock("next/navigation", () => ({ usePathname: () => "/archiveur" }));
vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const amel = {
  id: "1",
  nom: "Amel Haddad",
  courriel: "amel@exemple.com",
  role: "archiveur" as const,
  organisation: "Fonds Mémoire du Sud",
};

describe("Espace archiveur (maquette C1)", () => {
  it("le menu de gauche ne contient que les rubriques, avec « À vérifier (1) »", () => {
    render(<NavigationArchiveur aVerifier={1} />);
    const liens = screen.getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(liens).toEqual([
      "/archiveur",
      "/archiveur/archives",
      "/archiveur/a-verifier",
      "/archiveur/revenus",
      "/archiveur/parametres",
    ]);
    expect(screen.getByText(/\(1\)/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Se déconnecter" })).not.toBeInTheDocument();
  });

  it("l'en-tête porte l'organisation, « Voir le site » et « Se déconnecter » dans le menu du compte", async () => {
    const u = userEvent.setup();
    render(<EnTeteArchiveur utilisateur={amel} />);
    expect(screen.getByText("Espace archiveur")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir le site" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("searchbox", { name: "Rechercher dans mes archives" }).closest("form")).toHaveAttribute(
      "action",
      "/archiveur/archives",
    );
    await u.click(screen.getByRole("button", { name: /Fonds Mémoire du Sud/ }));
    expect(screen.getByRole("menuitem", { name: "Paramètres" })).toHaveAttribute("href", "/archiveur/parametres");
    await u.click(screen.getByRole("menuitem", { name: "Se déconnecter" }));
    expect(seDeconnecter).toHaveBeenCalledOnce();
  });
});
