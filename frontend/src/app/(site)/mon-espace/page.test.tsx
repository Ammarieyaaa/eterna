/** B8 · Mon espace : licences, demandes éducation, factures, favoris, états. */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/mon-espace",
}));

import { ENTREES_MENU_COMPTE } from "@/components/MenuCompte";
import { PageMonEspaceClient } from "./PageMonEspaceClient";

const LICENCES = [
  {
    id: "l1",
    numero: "ETR-2026-00001",
    sequence_id: "s1",
    usage: "documentaire",
    statut: "active",
    prix_millimes: 90000,
    part_archiveur_millimes: 63000,
    part_eterna_millimes: 27000,
    territoire: "monde entier",
    debut: "2026-11-18T00:00:00+00:00",
    fin: "2028-11-18T00:00:00+00:00",
    cree_le: "2026-11-18T00:00:00+00:00",
    sequence_titre: "Premier hiver à Montréal",
    facture_numero: "F-2026-00001",
    archiveur: "Famille Tremblay",
  },
];

const DEMANDES = [
  { id: "d1", sequence_id: "s1", etablissement: "U", statut_personne: "E", projet: "P", decision: "en_attente", cree_le: "2026-11-17T00:00:00+00:00", sequence_titre: "Premier hiver à Montréal" },
  { id: "d2", sequence_id: "s3", etablissement: "U", statut_personne: "E", projet: "P", decision: "refusee", motif_refus: "Le document a expiré.", cree_le: "2025-10-20T00:00:00+00:00", sequence_titre: "Rumba au bord du fleuve" },
];

const FACTURES = [{ numero: "F-2026-00001", licence_id: "l1", sequence_titre: "Premier hiver à Montréal", montant_millimes: 90000, emise_le: "2026-11-18T00:00:00+00:00" }];

const FICHE = {
  id: "s9",
  titre: "Chants de femmes",
  description: null,
  lieu: "Kabylie, Algérie",
  annee: 1980,
  langues: ["ber"],
  duree_s: 310,
  archiveur: "X",
  accord_personnes: true,
  personnes_filmees: 4,
  prix_des: 40000,
  gratuit_education: true,
  part_archiveur_pourcent: 70,
  transcription: { relue: true, verifiee_par: null, produite_par_ia: true, lignes: [] },
  droits: { peut: [], ne_peut_pas: [] },
  apercu: null,
  langues_sous_titres: [],
  similaires: [],
};

function fausseApi(vide = false) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) => {
      const u = String(url);
      if (u.endsWith("/comptes/moi")) return Promise.resolve(Response.json({ nom: "Nadia Benali", organisation: null }));
      if (u.endsWith("/licences/education")) return Promise.resolve(Response.json(vide ? [] : DEMANDES));
      if (u.endsWith("/licences")) return Promise.resolve(Response.json(vide ? [] : LICENCES));
      if (u.endsWith("/factures")) return Promise.resolve(Response.json(vide ? [] : FACTURES));
      if (u.endsWith("/favoris")) return Promise.resolve(Response.json(vide ? [] : ["s9", "s-retiree"]));
      if (u.endsWith("/sequences/s9")) return Promise.resolve(Response.json(FICHE));
      return Promise.resolve(Response.json({ detail: "Cette séquence n'est pas disponible." }, { status: 404 }));
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("B8 · mon espace", () => {
  it("licences : séquence, archiveur, usage, valable jusqu'au, attestation", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    const section = within(await screen.findByRole("region", { name: "Mes licences" }));
    expect(await section.findByRole("link", { name: "Premier hiver à Montréal" })).toHaveAttribute("href", "/sequences/s1");
    expect(section.getByText("Famille Tremblay")).toBeInTheDocument();
    expect(section.getByText("Documentaire")).toBeInTheDocument();
    expect(section.getByText("18 novembre 2028")).toBeInTheDocument();
    expect(section.getByRole("link", { name: /Attestation \(PDF\)/ })).toHaveAttribute("href", "/api/licences/l1/attestation.pdf");
  });

  it("demandes éducation : en attente, refusée avec la raison et un nouveau justificatif", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    const section = within(await screen.findByRole("region", { name: "Mes demandes de licence éducation" }));
    expect(await section.findByText("En attente")).toBeInTheDocument();
    expect(section.getByText("Refusée")).toBeInTheDocument();
    expect(section.getByText("Le document a expiré.")).toBeInTheDocument();
    expect(section.getByRole("link", { name: "Envoyer un autre justificatif" })).toHaveAttribute("href", "/sequences/s3/licence");
  });

  it("factures en PDF, paiement annoncé comme simulé", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    const section = within(await screen.findByRole("region", { name: "Mes factures" }));
    expect(await section.findByText("90 DT")).toBeInTheDocument();
    expect(section.getByRole("link", { name: /PDF/ })).toHaveAttribute("href", "/api/licences/l1/facture.pdf");
    expect(section.getByText(/Paiements simulés pour la démo/)).toBeInTheDocument();
  });

  it("favoris : seulement les séquences encore visibles", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    expect(await screen.findByRole("link", { name: "Chants de femmes" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("tout vide : phrases utiles", async () => {
    fausseApi(true);
    render(<PageMonEspaceClient />);
    expect(await screen.findByText(/Vous n'avez pas encore de licence/)).toBeInTheDocument();
    expect(screen.getByText(/Aucune demande/)).toBeInTheDocument();
    expect(screen.getByText(/Aucun favori/)).toBeInTheDocument();
  });

  it("erreur : « Réessayer »", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    render(<PageMonEspaceClient />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fausseApi();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("region", { name: "Mes licences" })).toBeInTheDocument();
  });

  it("le menu du compte ouvre les bonnes sections", () => {
    expect(ENTREES_MENU_COMPTE.find((e) => e.libelle === "Mes licences")?.href).toBe("/mon-espace#licences");
    expect(ENTREES_MENU_COMPTE.find((e) => e.libelle === "Mes demandes")?.href).toBe("/mon-espace#demandes");
  });
});
