/** C13 · Paramètres de l'archiveur : organisation, téléphone masqué, RIB, retrait de tout. */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageParametresArchiveurClient } from "./PageParametresArchiveurClient";

vi.mock("@/components/deconnexion", () => ({ seDeconnecter: vi.fn() }));

const PARAMETRES = {
  organisation: "Fonds Mémoire du Sud",
  representant: "Amel Haddad",
  email: "amel@exemple.org",
  telephone: "+216 20 123 482",
  rib_fin: null as string | null,
  frequence_virement: "mensuel",
  archives_publiees: 2,
  statut_verification: "verifie",
  motif_verification: null,
  document_envoye: true,
};

function fausseApi() {
  const appels: Array<{ url: string; methode: string; corps: unknown }> = [];
  let etat = { ...PARAMETRES };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const methode = init?.method ?? "GET";
      const corps = init?.body ? JSON.parse(String(init.body)) : undefined;
      appels.push({ url: String(url), methode, corps });
      if (url === "/api/archiveur/parametres" && methode === "PATCH") {
        const c = corps as { rib?: string; frequence_virement?: string };
        etat = { ...etat, ...(c.rib ? { rib_fin: c.rib.slice(-4) } : {}), ...(c.frequence_virement ? { frequence_virement: c.frequence_virement } : {}) };
        return Promise.resolve(Response.json(etat));
      }
      if (url === "/api/archiveur/parametres") return Promise.resolve(Response.json(etat));
      if (url === "/api/archiveur/retirer-tout") return Promise.resolve(Response.json({ archives_retirees: 2 }));
      if (url === "/api/comptes/moi/sessions") return Promise.resolve(Response.json({ total: 1 }));
      return Promise.resolve(Response.json({}));
    }),
  );
  return appels;
}

afterEach(() => vi.unstubAllGlobals());

describe("C13 · Paramètres de l'archiveur", () => {
  it("affiche les sections de la maquette, téléphone masqué", async () => {
    fausseApi();
    render(<PageParametresArchiveurClient />);
    for (const titre of ["Organisation", "Signature", "Virements", "Connexion et sécurité", "Mes archives"]) {
      expect(await screen.findByRole("heading", { name: titre })).toBeInTheDocument();
    }
    expect(screen.getByText("Fonds Mémoire du Sud")).toBeInTheDocument();
    expect(screen.getByText("+216 •• ••• 482")).toBeInTheDocument();
    expect(screen.getByText("Chaque mois, le 1er")).toBeInTheDocument();
    expect(screen.getByText(/aucun virement réel/)).toBeInTheDocument();
  });

  it("enregistre le RIB et n'en montre que la fin", async () => {
    const appels = fausseApi();
    const u = userEvent.setup();
    render(<PageParametresArchiveurClient />);
    const virements = await screen.findByRole("region", { name: "Virements" });
    await u.click(within(virements).getAllByRole("button", { name: "Modifier" })[0]!);
    await u.type(screen.getByLabelText("Compte bancaire"), "08006012345678901234");
    await u.type(screen.getByLabelText("Votre mot de passe, pour confirmer ce changement"), "secret");
    await u.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("RIB se terminant par 1234")).toBeInTheDocument();
    expect(appels.find((a) => a.methode === "PATCH")?.corps).toEqual({
      rib: "08006012345678901234",
      mot_de_passe: "secret",
    });
  });

  it("retire toutes les archives après confirmation par mot de passe", async () => {
    const appels = fausseApi();
    const u = userEvent.setup();
    render(<PageParametresArchiveurClient />);
    await u.click(await screen.findByRole("button", { name: "Tout retirer" }));
    expect(screen.getByText(/Vos 2 archives publiées disparaîtront/)).toBeInTheDocument();
    await u.type(screen.getByLabelText("Votre mot de passe, pour confirmer"), "secret");
    await u.click(screen.getByRole("button", { name: "Retirer toutes mes archives" }));
    expect(await screen.findByText(/2 archives retirées/)).toBeInTheDocument();
    expect(appels.find((a) => a.url === "/api/archiveur/retirer-tout")?.corps).toEqual({ mot_de_passe: "secret" });
  });
});
