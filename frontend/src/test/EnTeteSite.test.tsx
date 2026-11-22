import { render as renderBase, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextIntlClientProvider } from "next-intl";
import messages from "../../messages/fr.json";
import { EnTeteSite } from "@/components/EnTeteSite";

function render(ui: React.ReactElement) {
  return renderBase(
    <NextIntlClientProvider locale="fr" messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

const chemin = vi.hoisted(() => ({ valeur: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => chemin.valeur,
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const nadia = { id: "1", nom: "Nadia Benali", courriel: "nadia@exemple.com", role: "createur" as const };
const amel = { id: "2", nom: "Amel Haddad", courriel: "amel@exemple.com", role: "archiveur" as const };

describe("EnTeteSite (maquette B2)", () => {
  beforeEach(() => {
    chemin.valeur = "/sequences/42";
  });

  it("affiche la barre de recherche hors de l'accueil, vers /recherche", () => {
    render(<EnTeteSite utilisateur={nadia} />);
    const champ = screen.getByRole("searchbox", { name: "Rechercher dans les archives" });
    expect(champ).toHaveAttribute("placeholder", "Rechercher une scène, un lieu, une langue");
    expect(champ.closest("form")).toHaveAttribute("action", "/recherche");
  });

  it("masque la recherche sur l'accueil, qui a sa grande barre", () => {
    chemin.valeur = "/";
    render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Rechercher" })).not.toBeInTheDocument();
  });

  it("visiteur : les rubriques mènent seulement à des pages ou des sections qui existent", () => {
    render(<EnTeteSite utilisateur={null} />);
    expect(screen.queryByRole("link", { name: "Collections" })).not.toBeInTheDocument();
    // Hors accueil, la barre de recherche remplace « Explorer » (même destination).
    expect(screen.queryByRole("link", { name: "Explorer" })).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Rechercher dans les archives" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Comment ça marche" })).toHaveAttribute("href", "/#titre-etapes");
    expect(screen.getByRole("link", { name: "Pour les archiveurs" })).toHaveAttribute("href", "/#titre-archiveurs");
  });

  it("mène le logo à l'accueil", () => {
    render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.getByRole("link", { name: "Eterna, accueil" })).toHaveAttribute("href", "/");
  });

  it("créateur connecté : un seul menu « Mon espace », sans rubriques de présentation ni lien en double", () => {
    render(<EnTeteSite utilisateur={nadia} />);
    expect(screen.getByRole("button", { name: /mon espace/i })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mes licences" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Rubriques" })).not.toBeInTheDocument();
  });

  it("archiveur : pas de « Mes licences », son menu mène à son espace", () => {
    render(<EnTeteSite utilisateur={amel} />);
    expect(screen.queryByRole("link", { name: "Mes licences" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /mon espace/i })).toBeInTheDocument();
  });

  it("sans compte : « Se connecter » et « Créer un compte »", () => {
    render(<EnTeteSite utilisateur={null} />);
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion");
    expect(screen.getByRole("link", { name: "Créer un compte" })).toHaveAttribute("href", "/inscription");
    expect(screen.queryByRole("button", { name: /mon espace/i })).not.toBeInTheDocument();
  });
});
