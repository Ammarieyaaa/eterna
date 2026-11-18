import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EnTeteSite } from "@/components/EnTeteSite";

const chemin = vi.hoisted(() => ({ valeur: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => chemin.valeur }));
vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const nadia = { id: "1", nom: "Nadia Benali", courriel: "nadia@exemple.com", role: "createur" as const };

describe("EnTeteSite", () => {
  beforeEach(() => {
    chemin.valeur = "/sequences/42";
  });

  it("masque la recherche quand afficherRecherche=false", () => {
    render(<EnTeteSite utilisateur={nadia} afficherRecherche={false} />);
    expect(screen.queryByRole("link", { name: "Rechercher" })).not.toBeInTheDocument();
  });

  it("affiche la recherche quand afficherRecherche=true", () => {
    render(<EnTeteSite utilisateur={nadia} afficherRecherche />);
    expect(screen.getByRole("link", { name: "Rechercher" })).toHaveAttribute("href", "/recherche");
  });

  it("masque la recherche par défaut sur l'accueil seulement", () => {
    chemin.valeur = "/";
    const { unmount } = render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.queryByRole("link", { name: "Rechercher" })).not.toBeInTheDocument();
    unmount();
    chemin.valeur = "/recherche";
    render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.getByRole("link", { name: "Rechercher" })).toBeInTheDocument();
  });

  it("mène le logo à l'accueil", () => {
    render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.getByRole("link", { name: "Eterna, accueil" })).toHaveAttribute("href", "/");
  });

  it("propose « Se connecter » sans compte, et le menu du compte sinon", () => {
    const { unmount } = render(<EnTeteSite utilisateur={null} />);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion");
    expect(screen.queryByRole("button", { name: /mon espace/i })).not.toBeInTheDocument();
    unmount();
    render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.getByRole("button", { name: /mon espace/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Se connecter" })).not.toBeInTheDocument();
  });
});
