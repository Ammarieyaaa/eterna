/** « Mot de passe oublié » et choix du nouveau mot de passe. */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageNouveauMotDePasseClient } from "../mot-de-passe/nouveau/PageNouveauMotDePasseClient";
import { PageMotDePasseOublieClient } from "./PageMotDePasseOublieClient";

afterEach(() => vi.unstubAllGlobals());

function repondre(statut: number, corps: unknown = {}) {
  const appels: Array<{ url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      appels.push({ url: String(url), corps: JSON.parse(String(init?.body ?? "{}")) });
      return Promise.resolve(Response.json(corps, { status: statut }));
    }),
  );
  return appels;
}

describe("Mot de passe oublié", () => {
  it("refuse une adresse invalide sans appeler l'API", async () => {
    const appels = repondre(202);
    const u = userEvent.setup();
    render(<PageMotDePasseOublieClient />);
    await u.type(screen.getByLabelText("E-mail"), "pas-une-adresse");
    await u.click(screen.getByRole("button", { name: "Recevoir un lien" }));
    expect(screen.getByText("Saisissez une adresse e-mail valide.")).toBeInTheDocument();
    expect(appels).toHaveLength(0);
  });

  it("confirme sans dire si le compte existe, et annonce le mode démo", async () => {
    const appels = repondre(202, { statut: "envoye" });
    const u = userEvent.setup();
    render(<PageMotDePasseOublieClient />);
    await u.type(screen.getByLabelText("E-mail"), "nadia@exemple.org");
    await u.click(screen.getByRole("button", { name: "Recevoir un lien" }));
    expect(await screen.findByText(/Si un compte existe pour cette adresse/)).toBeInTheDocument();
    expect(screen.getByText(/Mode démo : aucun e-mail/)).toBeInTheDocument();
    expect(appels[0]).toEqual({ url: "/api/comptes/mot-de-passe-oublie", corps: { email: "nadia@exemple.org" } });
  });
});

describe("Nouveau mot de passe", () => {
  it("sans jeton, renvoie vers « Mot de passe oublié »", () => {
    render(<PageNouveauMotDePasseClient jeton="" />);
    expect(screen.getByRole("link", { name: "Mot de passe oublié" })).toHaveAttribute("href", "/mot-de-passe-oublie");
  });

  it("vérifie la confirmation, puis enregistre et propose de se connecter", async () => {
    const appels = repondre(200, { statut: "reinitialise" });
    const u = userEvent.setup();
    render(<PageNouveauMotDePasseClient jeton="jeton-de-test-assez-long" />);
    await u.type(screen.getByLabelText("Nouveau mot de passe"), "nouveau-mdp-1");
    await u.type(screen.getByLabelText("Confirmez le mot de passe"), "nouveau-mdp-2");
    await u.click(screen.getByRole("button", { name: "Enregistrer le mot de passe" }));
    expect(screen.getByRole("alert")).toHaveTextContent("pas identiques");
    await u.clear(screen.getByLabelText("Confirmez le mot de passe"));
    await u.type(screen.getByLabelText("Confirmez le mot de passe"), "nouveau-mdp-1");
    await u.click(screen.getByRole("button", { name: "Enregistrer le mot de passe" }));
    expect(await screen.findByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/connexion");
    expect(appels[0]?.corps).toEqual({ jeton: "jeton-de-test-assez-long", mot_de_passe: "nouveau-mdp-1" });
  });

  it("lien expiré : message de l'API et lien pour en demander un autre", async () => {
    repondre(400, { detail: "Ce lien n'est plus valable. Demandez-en un nouveau : il dure 30 minutes." });
    const u = userEvent.setup();
    render(<PageNouveauMotDePasseClient jeton="jeton-de-test-assez-long" />);
    await u.type(screen.getByLabelText("Nouveau mot de passe"), "nouveau-mdp-1");
    await u.type(screen.getByLabelText("Confirmez le mot de passe"), "nouveau-mdp-1");
    await u.click(screen.getByRole("button", { name: "Enregistrer le mot de passe" }));
    expect(await screen.findByRole("link", { name: "Demander un nouveau lien" })).toBeInTheDocument();
  });
});
