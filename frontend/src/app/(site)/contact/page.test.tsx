/** « Nous écrire » : envoi, erreurs en français, confirmation. */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageContactClient } from "./PageContactClient";

afterEach(() => vi.unstubAllGlobals());

function fausseApi(statut = 201) {
  const appels: Array<{ url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      appels.push({ url: String(url), corps: JSON.parse(String(init?.body ?? "{}")) });
      return Promise.resolve(Response.json(statut === 201 ? { id: "m1", statut: "nouveau" } : { detail: "x" }, { status: statut }));
    }),
  );
  return appels;
}

describe("Nous écrire", () => {
  it("préremplit le compte connecté, envoie le message et confirme", async () => {
    const appels = fausseApi();
    const u = userEvent.setup();
    render(<PageContactClient nom="Nadia Benali" courriel="nadia@exemple.org" />);
    expect(screen.getByLabelText("Votre nom")).toHaveValue("Nadia Benali");
    await u.selectOptions(screen.getByLabelText("Sujet"), "archives");
    await u.type(screen.getByLabelText("Votre message"), "Je garde les films de ma famille.");
    await u.click(screen.getByRole("button", { name: "Envoyer le message" }));
    expect(await screen.findByRole("heading", { name: "Message envoyé" })).toBeInTheDocument();
    expect(appels[0]).toEqual({
      url: "/api/contact",
      corps: { nom: "Nadia Benali", email: "nadia@exemple.org", sujet: "archives", message: "Je garde les films de ma famille." },
    });
  });

  it("explique une erreur de saisie en français", async () => {
    fausseApi(422);
    const u = userEvent.setup();
    render(<PageContactClient nom="" courriel="" />);
    await u.click(screen.getByRole("button", { name: "Envoyer le message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Vérifiez votre adresse e-mail");
  });
});
