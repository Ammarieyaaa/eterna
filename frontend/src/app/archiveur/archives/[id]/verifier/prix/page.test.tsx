/** C9 · Valider les prix : saisie en DT, part de 80 %, validation par séquence, séquences bloquées, envoi. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/verifier/prix",
}));

import { millimes, PagePrixClient, partArchiveur } from "./PagePrixClient";

const ETAPES = [
  { etape: "sequences", libelle: "Séquences", requise: true, validee: true, detail: null },
  { etape: "prix", libelle: "Prix", requise: true, validee: false, detail: null },
];

const SEQUENCES = [
  { id: "s1", numero: 1, titre: "L'ouverture du souk", prix_documentaire_millimes: 90000, statut: "brouillon", validations: [], accords: [] },
  { id: "s2", numero: 2, titre: "La rue des dinandiers", prix_documentaire_millimes: null, statut: "brouillon", validations: [], accords: [] },
  {
    id: "s3",
    numero: 3,
    titre: "Le café du coin",
    prix_documentaire_millimes: null,
    statut: "brouillon",
    validations: [],
    accords: [{ id: "p", description: "Client", statut: "manquant" }],
  },
];

function fausseApi(sequences: unknown[] = SEQUENCES) {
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
      if (u.endsWith("/sequences")) return Promise.resolve(Response.json(sequences));
      return Promise.resolve(Response.json({ id: "a1", titre: "Médina de Tunis, 1990", options_ia: {} }));
    }),
  );
  return envois;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("C9 · valider les prix", () => {
  it("affiche la proposition de l'IA (prix, fourchette, raison) sans la valider à la place de l'archiveur", async () => {
    fausseApi([
      {
        ...SEQUENCES[0],
        prix_propose: {
          prix_documentaire_millimes: 94000,
          fourchette_basse_millimes: 75000,
          fourchette_haute_millimes: 113000,
          prix_reseaux_millimes: 42000,
          raison: "2 min 30 (longue), années 1970 (ancienne), aucune séquence proche publiée",
          propose_par: "ia",
        },
      },
    ]);
    render(<PagePrixClient archiveId="a1" />);
    expect(await screen.findByRole("columnheader", { name: "Proposé par l'IA" })).toBeInTheDocument();
    expect(screen.getByText("94 DT")).toBeInTheDocument();
    expect(screen.getByText("entre 75 et 113 DT")).toBeInTheDocument();
    expect(screen.getByText(/2 min 30 \(longue\), années 1970/)).toBeInTheDocument();
    expect(screen.getByText(/Eterna propose un prix pour un usage documentaire/)).toBeInTheDocument();
    expect(screen.queryByText(/Aucune proposition de prix pour l'instant/)).not.toBeInTheDocument();
    // Transparence : la proposition vient d'une formule, pas d'une IA.
    expect(screen.getByText(/Prix proposé par une formule/)).toBeInTheDocument();
    // Règle 8 : c'est l'archiveur qui coche « Validé ».
    expect(screen.getByLabelText("Prix validé, séquence 1")).not.toBeChecked();
  });

  it("prix existant, part de l'archiveur, séquence bloquée sans prix, aucune proposition de l'IA inventée", async () => {
    fausseApi();
    render(<PagePrixClient archiveId="a1" />);
    expect(await screen.findByDisplayValue("90")).toBeInTheDocument();
    expect(screen.getByText("72 DT")).toBeInTheDocument();
    expect(screen.getByText("Bloquée, accord manquant : elle ne sera pas mise en vente.")).toBeInTheDocument();
    expect(screen.getByText(/Aucune proposition de prix pour l'instant/)).toBeInTheDocument();
    expect(screen.getByText("0 prix validé sur 2")).toBeInTheDocument();
  });

  it("validation impossible sans prix ; « Passer à la signature » quand tout est validé, puis envoi en millimes", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PagePrixClient archiveId="a1" />);
    await screen.findByDisplayValue("90");
    expect(screen.getByLabelText("Prix validé, séquence 2")).toBeDisabled();
    await u.type(screen.getByLabelText("Votre prix, séquence 2"), "120");
    expect(screen.getByText("96 DT")).toBeInTheDocument();
    await u.click(screen.getByLabelText("Prix validé, séquence 1"));
    const bouton = screen.getByRole("button", { name: "Passer à la signature" });
    expect(bouton).toBeDisabled();
    await u.click(screen.getByLabelText("Prix validé, séquence 2"));
    await u.click(bouton);
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/verifier/signer"));
    expect(envois).toEqual([
      { url: "/api/sequences/s1", corps: { prix_documentaire_millimes: 90000, valide: { prix: true } } },
      { url: "/api/sequences/s2", corps: { prix_documentaire_millimes: 120000, valide: { prix: true } } },
      { url: "/api/sequences/s3", corps: { valide: { prix: true } } },
    ]);
  });

  it("changer un prix retire sa validation", async () => {
    fausseApi();
    const u = userEvent.setup();
    render(<PagePrixClient archiveId="a1" />);
    await screen.findByDisplayValue("90");
    await u.click(screen.getByLabelText("Prix validé, séquence 1"));
    await u.type(screen.getByLabelText("Votre prix, séquence 1"), "5");
    expect(screen.getByLabelText("Prix validé, séquence 1")).not.toBeChecked();
  });

  it("lecture des prix et part de 80 %", () => {
    expect(millimes("90")).toBe(90000);
    expect(millimes("90,5 DT")).toBe(90500);
    expect(millimes("abc")).toBeNull();
    expect(partArchiveur(90000)).toBe(72000);
    expect(partArchiveur(40500)).toBe(32400);
  });
});
