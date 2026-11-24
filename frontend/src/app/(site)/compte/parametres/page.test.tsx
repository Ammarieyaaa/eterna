/** B10 · Paramètres du compte : profil, mot de passe, sessions, notifications, confidentialité. */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageParametresClient } from "./PageParametresClient";

vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const COMPTE = {
  id: "u1",
  email: "nadia@exemple.org",
  nom: "Nadia Benali",
  role: "createur",
  organisation: "Documentariste",
  telephone: null,
  preferences: {},
};

type Appel = { url: string; methode: string; corps: unknown };

function fausseApi(reponses: Record<string, (corps: unknown) => Response> = {}) {
  const appels: Appel[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const methode = init?.method ?? "GET";
      const corps = init?.body ? JSON.parse(String(init.body)) : undefined;
      appels.push({ url: String(url), methode, corps });
      const cle = `${methode} ${url}`;
      if (reponses[cle]) return Promise.resolve(reponses[cle](corps));
      if (cle === "GET /api/comptes/moi") return Promise.resolve(Response.json(COMPTE));
      if (cle === "PATCH /api/comptes/moi") return Promise.resolve(Response.json({ ...COMPTE, ...(corps as object) }));
      if (cle === "GET /api/comptes/moi/sessions") return Promise.resolve(Response.json({ total: 3 }));
      if (cle === "POST /api/comptes/moi/sessions/fermer-autres") return Promise.resolve(Response.json({ total: 1 }));
      return Promise.resolve(Response.json({}));
    }),
  );
  return appels;
}

afterEach(() => vi.unstubAllGlobals());

describe("B10 · Paramètres du compte", () => {
  it("affiche les 5 sections de la maquette, sans carte bancaire inventée", async () => {
    fausseApi();
    render(<PageParametresClient />);
    for (const titre of ["Profil", "Connexion et sécurité", "Paiement", "Notifications", "Confidentialité"]) {
      expect(await screen.findByRole("heading", { name: titre })).toBeInTheDocument();
    }
    expect(screen.getByText("nadia@exemple.org")).toBeInTheDocument();
    expect(screen.getByText(/Eterna ne garde aucune donnée bancaire/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir mes factures" })).toHaveAttribute("href", "/mon-espace?onglet=factures");
  });

  it("modifie le nom sur place", async () => {
    const appels = fausseApi();
    const u = userEvent.setup();
    render(<PageParametresClient />);
    const profil = await screen.findByRole("region", { name: "Profil" });
    await u.click(within(profil).getAllByRole("button", { name: "Modifier" })[0]!);
    const champ = screen.getByLabelText("Nom");
    await u.clear(champ);
    await u.type(champ, "Nadia B.");
    await u.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(screen.getByText("Nadia B.")).toBeInTheDocument());
    expect(appels.find((a) => a.methode === "PATCH")?.corps).toEqual({ nom: "Nadia B." });
  });

  it("change le mot de passe, avec contrôle de la confirmation et message de l'API", async () => {
    const appels = fausseApi({
      "POST /api/comptes/moi/mot-de-passe": () =>
        Response.json({ detail: "Le mot de passe actuel est incorrect." }, { status: 400 }),
    });
    const u = userEvent.setup();
    render(<PageParametresClient />);
    const securite = await screen.findByRole("region", { name: "Connexion et sécurité" });
    await u.click(within(securite).getByRole("button", { name: "Modifier" }));
    await u.type(screen.getByLabelText("Mot de passe actuel"), "faux");
    await u.type(screen.getByLabelText("Nouveau mot de passe"), "nouveau-mdp-1");
    await u.type(screen.getByLabelText("Confirmez le nouveau mot de passe"), "autre-chose");
    await u.click(screen.getByRole("button", { name: "Changer le mot de passe" }));
    expect(screen.getByRole("alert")).toHaveTextContent("pas identiques");
    expect(appels.some((a) => a.url.endsWith("/mot-de-passe"))).toBe(false);

    await u.clear(screen.getByLabelText("Confirmez le nouveau mot de passe"));
    await u.type(screen.getByLabelText("Confirmez le nouveau mot de passe"), "nouveau-mdp-1");
    await u.click(screen.getByRole("button", { name: "Changer le mot de passe" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Le mot de passe actuel est incorrect.");
  });

  it("déconnecte les autres appareils", async () => {
    fausseApi();
    const u = userEvent.setup();
    render(<PageParametresClient />);
    expect(await screen.findByText("Ce navigateur et 2 autres appareils")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Déconnecter les autres appareils" }));
    expect(await screen.findByText("Ce navigateur seulement")).toBeInTheDocument();
  });

  it("enregistre une préférence de notification tout de suite", async () => {
    const appels = fausseApi();
    const u = userEvent.setup();
    render(<PageParametresClient />);
    const case_ = await screen.findByLabelText("Les nouvelles archives dans mes thèmes");
    expect(case_).not.toBeChecked();
    await u.click(case_);
    expect(case_).toBeChecked();
    await waitFor(() =>
      expect(appels.find((a) => a.methode === "PATCH")?.corps).toEqual({ preferences: { nouveautes: true } }),
    );
  });

  it("propose « Télécharger mes données » et une suppression confirmée par le mot de passe", async () => {
    fausseApi();
    const u = userEvent.setup();
    render(<PageParametresClient />);
    expect(await screen.findByRole("link", { name: "Télécharger" })).toHaveAttribute("href", "/api/comptes/moi/donnees");
    await u.click(screen.getByRole("button", { name: "Supprimer mon compte" }));
    expect(screen.getByLabelText("Votre mot de passe, pour confirmer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Supprimer définitivement" })).toBeInTheDocument();
  });

  it("explique une erreur de chargement et propose de réessayer", async () => {
    fausseApi({ "GET /api/comptes/moi": () => Response.json({}, { status: 500 }) });
    render(<PageParametresClient />);
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
