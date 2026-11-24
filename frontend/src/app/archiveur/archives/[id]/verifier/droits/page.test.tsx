/** C8 · Droits et accords : détenteur, personnes filmées, « restera bloquée », toujours interdit, validation. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/verifier/droits",
}));

import fr from "../../../../../../../messages/fr.json";
import { bloquee, PageDroitsClient, TOUJOURS_INTERDIT } from "./PageDroitsClient";

const ETAPES = [
  { etape: "sequences", libelle: "Séquences", requise: true, validee: true, detail: null },
  { etape: "droits", libelle: "Droits et accords", requise: true, validee: false, detail: null },
  { etape: "prix", libelle: "Prix", requise: true, validee: false, detail: null },
];

const SEQUENCES = [
  {
    id: "s1",
    numero: 1,
    debut_s: 0,
    fin_s: 42,
    titre: null,
    prix_documentaire_millimes: null,
    statut: "brouillon",
    validations: [],
    accords: [{ id: "p1", description: "Commerçant, rue des dinandiers", statut: "accord" }],
  },
  {
    id: "s2",
    numero: 2,
    debut_s: 42,
    fin_s: 80,
    titre: null,
    prix_documentaire_millimes: null,
    statut: "brouillon",
    validations: [],
    accords: [{ id: "p2", description: "Client du café", statut: "manquant" }],
  },
];

function fausseApi(droits = true) {
  const envois: Array<{ methode: string; url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      const methode = init?.method ?? "GET";
      if (methode !== "GET") {
        envois.push({ methode, url: u, corps: JSON.parse(String(init!.body)) });
        return Promise.resolve(Response.json({}));
      }
      if (u.endsWith("/comptes/moi")) return Promise.resolve(Response.json({ nom: "Amel Haddad", organisation: "Fonds Mémoire du Sud" }));
      if (u.endsWith("/verification"))
        return Promise.resolve(Response.json({ archive_id: "a1", statut_archive: "a_verifier", etapes: ETAPES, signature_possible: false }));
      if (u.endsWith("/sequences")) return Promise.resolve(Response.json(SEQUENCES));
      return Promise.resolve(Response.json({ id: "a1", titre: "Médina de Tunis, 1990", options_ia: {}, droits_detenus: droits }));
    }),
  );
  return envois;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("C8 · droits et accords", () => {
  it("détenteur, personnes filmées par séquence, séquence sans accord « restera bloquée », toujours interdit", async () => {
    fausseApi();
    render(<PageDroitsClient archiveId="a1" />);
    expect(await screen.findByDisplayValue("Commerçant, rue des dinandiers")).toBeInTheDocument();
    expect(await screen.findByText("Fonds Mémoire du Sud")).toBeInTheDocument();
    expect(screen.getByText("Amel Haddad")).toBeInTheDocument();
    expect(screen.getByText("La séquence 2 restera bloquée tant qu'un accord manque.")).toBeInTheDocument();
    expect(screen.queryByText(/La séquence 1 restera bloquée/)).not.toBeInTheDocument();
    for (const cle of TOUJOURS_INTERDIT) expect(screen.getByText(fr.verifier_droits.interdit[cle])).toBeInTheDocument();
    expect(screen.getByText("1 séquence publiable, 1 bloquée")).toBeInTheDocument();
  });

  it("changer un accord met à jour le résumé ; valider envoie les personnes puis valide l'étape", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageDroitsClient archiveId="a1" />);
    await screen.findByDisplayValue("Client du café");
    await u.selectOptions(screen.getByLabelText("Accord de la personne 1, séquence 2"), "accord");
    expect(screen.getByText("2 séquences publiables, 0 bloquée")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Valider et continuer" }));
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/verifier/prix"));
    expect(envois[1]).toEqual({
      methode: "PATCH",
      url: "/api/sequences/s2/accords",
      corps: { personnes: [{ id: "p2", description: "Client du café", statut: "accord" }] },
    });
    expect(envois.at(-1)).toEqual({ methode: "POST", url: "/api/archives/a1/verification", corps: { etapes: ["droits"] } });
  });

  it("ajouter une personne : nouvel accord manquant, à décrire avant de valider", async () => {
    fausseApi();
    const u = userEvent.setup();
    render(<PageDroitsClient archiveId="a1" />);
    await screen.findByDisplayValue("Commerçant, rue des dinandiers");
    await u.click(screen.getAllByRole("button", { name: /Ajouter une personne/ })[0]!);
    expect(screen.getByText("La séquence 1 restera bloquée tant qu'un accord manque.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Valider et continuer" })).toBeDisabled();
    await u.type(screen.getByLabelText("Personne 2 de la séquence 1"), "Vendeuse d'épices");
    expect(screen.getByRole("button", { name: "Valider et continuer" })).toBeEnabled();
  });

  it("droits non confirmés au dépôt : publication impossible, dit clairement", async () => {
    fausseApi(false);
    render(<PageDroitsClient archiveId="a1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("vous n'avez pas confirmé détenir les droits");
    expect(screen.getByRole("button", { name: "Valider et continuer" })).toBeDisabled();
  });

  it("règle de blocage", () => {
    expect(bloquee([])).toBe(false);
    expect(bloquee([{ description: "x", statut: "accord" }])).toBe(false);
    expect(bloquee([{ description: "x", statut: "refuse" }])).toBe(true);
  });
});
