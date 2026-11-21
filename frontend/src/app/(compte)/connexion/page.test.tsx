/**
 * Tests de la page Connexion (A1).
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// Mocks Next.js et API
// ---------------------------------------------------------------------------

const routerPushMock = vi.fn();
const routerRefreshMock = vi.fn();
let paramSuite: string | null = null;
let paramErreur: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: routerPushMock,
    refresh: routerRefreshMock,
  }),
  useSearchParams: () => ({
    get: (cle: string) => (cle === "suite" ? paramSuite : cle === "erreur" ? paramErreur : null),
  }),
  usePathname: () => "/connexion",
}));

import { PageConnexionClient } from "@/app/(compte)/connexion/PageConnexionClient";
import { api, ErreurApi } from "@/lib/api";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PageConnexionClient – Connexion (A1)", () => {
  beforeEach(() => {
    paramSuite = null;
    routerPushMock.mockClear();
    routerRefreshMock.mockClear();
    vi.restoreAllMocks();
  });

  it("affiche le titre, le sous-titre et les éléments principaux", () => {
    render(<PageConnexionClient />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Connexion" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Pour chercher, acheter ou déposer des archives."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/E-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mot de passe/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Rester connecté/i)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Mot de passe oublié \?/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Se connecter" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Créer un compte" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Accès équipe Eterna" }),
    ).toBeInTheDocument();
  });

  it("propose « Continuer avec Google » (lien vers l'API), sans Microsoft", () => {
    paramSuite = "/recherche";
    render(<PageConnexionClient />);

    const lien = screen.getByRole("link", { name: /Continuer avec Google/i });
    expect(lien).toHaveAttribute("href", "/api/comptes/google?suite=%2Frecherche");
    expect(screen.queryByText(/Microsoft/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Bientôt")).not.toBeInTheDocument();
    paramSuite = null;
  });

  it("affiche le message d'un retour Google refusé (?erreur=google_equipe)", () => {
    paramErreur = "google_equipe";
    render(<PageConnexionClient />);
    expect(screen.getByRole("alert")).toHaveTextContent(/équipe/i);
    paramErreur = null;
  });

  it("« Accès équipe Eterna » explique le code de sécurité, sans adresse inventée", async () => {
    const utilisateur = userEvent.setup();
    render(<PageConnexionClient />);
    await utilisateur.click(screen.getByRole("button", { name: "Accès équipe Eterna" }));
    expect(screen.getByText(/un code de sécurité vous sera ensuite demandé/)).toBeInTheDocument();
    expect(screen.getByLabelText(/E-mail/i)).toHaveValue("");
  });

  it("redirige un créateur vers l'accueil / par défaut après connexion réussie", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "id-createur",
      email: "nadia.benali@exemple.org",
      nom: "Nadia Benali",
      role: "createur",
    });

    render(<PageConnexionClient />);

    await utilisateur.type(
      screen.getByLabelText(/E-mail/i),
      "nadia.benali@exemple.org",
    );
    await utilisateur.type(
      screen.getByLabelText(/Mot de passe/i),
      "Secret1234!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    expect(api.creer).toHaveBeenCalledWith("/comptes/connexion", {
      email: "nadia.benali@exemple.org",
      mot_de_passe: "Secret1234!",
      rester_connecte: false,
    });
    expect(routerPushMock).toHaveBeenCalledWith("/");
    expect(routerRefreshMock).toHaveBeenCalled();
  });

  it("redirige un archiveur vers /archiveur après connexion réussie", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "id-archiveur",
      email: "amel.haddad@exemple.org",
      nom: "Amel Haddad",
      role: "archiveur",
    });

    render(<PageConnexionClient />);

    await utilisateur.type(
      screen.getByLabelText(/E-mail/i),
      "amel.haddad@exemple.org",
    );
    await utilisateur.type(
      screen.getByLabelText(/Mot de passe/i),
      "Secret1234!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    expect(routerPushMock).toHaveBeenCalledWith("/archiveur");
  });

  it("redirige un administrateur vers /admin après connexion réussie", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "id-admin",
      email: "ines@eterna.io",
      nom: "Ines",
      role: "admin",
    });

    render(<PageConnexionClient />);

    await utilisateur.type(screen.getByLabelText(/E-mail/i), "ines@eterna.io");
    await utilisateur.type(
      screen.getByLabelText(/Mot de passe/i),
      "Secret1234!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    expect(routerPushMock).toHaveBeenCalledWith("/admin");
  });

  it("envoie l'équipe Eterna vers le code de sécurité (A4)", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "id-admin",
      email: "ines@eterna.io",
      nom: "Ines",
      role: "admin",
      code_requis: true,
    });

    render(<PageConnexionClient />);

    await utilisateur.type(screen.getByLabelText(/E-mail/i), "ines@eterna.io");
    await utilisateur.type(screen.getByLabelText(/Mot de passe/i), "Secret1234!");
    await utilisateur.click(screen.getByRole("button", { name: "Se connecter" }));

    expect(routerPushMock).toHaveBeenCalledWith("/equipe/code?suite=%2Fadmin");
  });

  it("redirige vers l'URL passée en paramètre ?suite= si présente", async () => {
    paramSuite = "/sequences/42";
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "id-createur",
      email: "nadia.benali@exemple.org",
      nom: "Nadia Benali",
      role: "createur",
    });

    render(<PageConnexionClient />);

    await utilisateur.type(
      screen.getByLabelText(/E-mail/i),
      "nadia.benali@exemple.org",
    );
    await utilisateur.type(
      screen.getByLabelText(/Mot de passe/i),
      "Secret1234!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    expect(routerPushMock).toHaveBeenCalledWith("/sequences/42");
  });

  it("affiche un message d'erreur générique en cas de 401 sans dévoiler le champ erroné", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockRejectedValueOnce(
      new ErreurApi("non_connecte", 401, "Identifiants incorrects"),
    );

    render(<PageConnexionClient />);

    await utilisateur.type(
      screen.getByLabelText(/E-mail/i),
      "inconnu@exemple.org",
    );
    await utilisateur.type(
      screen.getByLabelText(/Mot de passe/i),
      "MauvaisMotDePasse",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    const alerte = screen.getByRole("alert");
    expect(alerte).toHaveTextContent("E-mail ou mot de passe incorrect.");
  });

  it("affiche « Trop d'essais. Réessayez dans une minute. » en cas de 429", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockRejectedValueOnce(
      new ErreurApi("trop_de_requetes", 429, "Too Many Requests"),
    );

    render(<PageConnexionClient />);

    await utilisateur.type(screen.getByLabelText(/E-mail/i), "test@exemple.org");
    await utilisateur.type(
      screen.getByLabelText(/Mot de passe/i),
      "Secret1234!",
    );
    await utilisateur.click(
      screen.getByRole("button", { name: "Se connecter" }),
    );

    const alerte = screen.getByRole("alert");
    expect(alerte).toHaveTextContent(
      "Trop d'essais. Réessayez dans une minute.",
    );
  });
});
