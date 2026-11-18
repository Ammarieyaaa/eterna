/** C6 · Titres et descriptions : champs proposés, validation par séquence, enregistrement puis étape suivante. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/verifier/titres",
}));

import { corpsTitres, PageTitresClient } from "./PageTitresClient";

const ETAPES = [
  { etape: "sequences", libelle: "Séquences", requise: true, validee: true, detail: null },
  { etape: "titres", libelle: "Titres et descriptions", requise: true, validee: false, detail: null },
  { etape: "droits", libelle: "Droits et accords", requise: true, validee: false, detail: null },
];

const SEQUENCES = [
  {
    id: "s1",
    numero: 1,
    debut_s: 0,
    fin_s: 42,
    titre: "L'ouverture du souk à l'aube",
    description: "Les commerçants installent leurs étals.",
    lieu: "Tunis, médina",
    annee: 1990,
    mots_cles: ["souk", "matin"],
    prix_documentaire_millimes: null,
    statut: "brouillon",
    validations: ["sequences"],
    accords: [],
  },
  {
    id: "s2",
    numero: 2,
    debut_s: 42,
    fin_s: 80,
    titre: null,
    description: null,
    lieu: null,
    annee: null,
    mots_cles: [],
    prix_documentaire_millimes: null,
    statut: "brouillon",
    validations: ["sequences"],
    accords: [],
  },
];

function fausseApi() {
  const envois: Array<{ url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      if (init?.method === "PATCH") {
        envois.push({ url: u, corps: JSON.parse(String(init.body)) });
        return Promise.resolve(Response.json({}));
      }
      if (u.endsWith("/verification"))
        return Promise.resolve(Response.json({ archive_id: "a1", statut_archive: "a_verifier", etapes: ETAPES, signature_possible: false }));
      if (u.endsWith("/sequences")) return Promise.resolve(Response.json(SEQUENCES));
      return Promise.resolve(Response.json({ id: "a1", titre: "Médina de Tunis, 1990", options_ia: {} }));
    }),
  );
  return envois;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("C6 · titres et descriptions", () => {
  it("affiche les propositions, marquées « Proposé par l'IA » tant qu'elles ne sont pas validées", async () => {
    fausseApi();
    render(<PageTitresClient archiveId="a1" />);
    expect(await screen.findByDisplayValue("L'ouverture du souk à l'aube")).toBeInTheDocument();
    expect(screen.getByDisplayValue("souk, matin")).toBeInTheDocument();
    expect(screen.getByText("Proposé par l'IA")).toBeInTheDocument();
    expect(screen.getByText(/L'IA n'a rien proposé pour cette séquence/)).toBeInTheDocument();
    expect(screen.getByText("0 séquence validée sur 2")).toBeInTheDocument();
  });

  it("une séquence sans titre ne peut pas être validée", async () => {
    fausseApi();
    render(<PageTitresClient archiveId="a1" />);
    await screen.findByDisplayValue("L'ouverture du souk à l'aube");
    expect(screen.getByLabelText("Validé : séquence 2")).toBeDisabled();
  });

  it("« Valider et continuer » désactivé tant que tout n'est pas validé ; puis enregistre et passe à la suite", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageTitresClient archiveId="a1" />);
    await screen.findByDisplayValue("L'ouverture du souk à l'aube");
    const bouton = screen.getByRole("button", { name: "Valider et continuer" });
    await u.click(screen.getByLabelText("Validé : séquence 1"));
    expect(bouton).toBeDisabled();
    const titres = screen.getAllByLabelText("Titre");
    await u.type(titres[1]!, "La rue des dinandiers");
    await u.click(screen.getByLabelText("Validé : séquence 2"));
    expect(screen.getByText("2 séquences validées sur 2")).toBeInTheDocument();
    await u.click(bouton);
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/verifier/droits"));
    expect(envois).toHaveLength(2);
    expect(envois[1]).toEqual({
      url: "/api/sequences/s2",
      corps: { titre: "La rue des dinandiers", description: null, lieu: null, annee: null, mots_cles: [], valide: { titres: true } },
    });
  });

  it("corps envoyé : mots-clés découpés, année en nombre", () => {
    expect(
      corpsTitres({ titre: " T ", description: "", lieu: "Tunis", annee: "1990", mots: "souk, , matin", valide: false }),
    ).toEqual({ titre: "T", description: null, lieu: "Tunis", annee: 1990, mots_cles: ["souk", "matin"], valide: { titres: false } });
  });
});
