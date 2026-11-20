/** B8 · Mon espace : licences, demandes éducation, factures, favoris, états. */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/mon-espace",
  useSearchParams: () => new URLSearchParams(),
}));

/** Ouvre un onglet de « Mon espace » une fois les données chargées. */
async function ouvrirOnglet(nom: RegExp) {
  await userEvent.click(await screen.findByRole("tab", { name: nom }));
}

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

function fausseApi(vide = false, licences: unknown[] = LICENCES) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) => {
      const u = String(url);
      if (u.endsWith("/comptes/moi")) return Promise.resolve(Response.json({ nom: "Nadia Benali", organisation: null }));
      if (u.endsWith("/licences/education")) return Promise.resolve(Response.json(vide ? [] : DEMANDES));
      if (u.endsWith("/licences")) return Promise.resolve(Response.json(vide ? [] : licences));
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

  it("licence éducation : expirée ou bientôt finie, « Renouveler » ouvre l'usage éducation", async () => {
    const education = { ...LICENCES[0], usage: "education", prix_millimes: 0, part_archiveur_millimes: 0, part_eterna_millimes: 0 };
    fausseApi(false, [
      { ...education, id: "l2", sequence_id: "s2", statut: "expiree", fin: "2026-01-10T00:00:00+00:00", sequence_titre: "Rumba", renouvelable: true },
      { ...education, id: "l3", sequence_id: "s3", statut: "active", fin: "2026-12-01T00:00:00+00:00", sequence_titre: "Marché", renouvelable: true },
    ]);
    render(<PageMonEspaceClient />);
    const section = within(await screen.findByRole("region", { name: "Mes licences" }));
    expect(await section.findByText("Expirée")).toBeInTheDocument();
    expect(section.getByText("le 10 janvier 2026")).toBeInTheDocument();
    expect(section.getByText("Expire bientôt")).toBeInTheDocument();
    const liens = section.getAllByRole("link", { name: /Renouveler/ });
    expect(liens.map((l) => l.getAttribute("href"))).toEqual([
      "/sequences/s2/licence?usage=education",
      "/sequences/s3/licence?usage=education",
    ]);
    // Expirée : plus de téléchargement ; bientôt finie : encore téléchargeable.
    expect(section.getAllByRole("link", { name: /Télécharger la vidéo/ })).toHaveLength(1);
  });

  it("vue d'ensemble : licences, montant payé, part des archiveurs et pellicule des séquences", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    const apercu = within(await screen.findByRole("region", { name: "Vue d'ensemble" }));
    expect(apercu.getByText("licence active")).toBeInTheDocument();
    expect(apercu.getByText("demande éducation en cours")).toBeInTheDocument();
    expect(apercu.getByRole("img", { name: "Partage de vos achats : 63 DT aux archiveurs, 27 DT à Eterna" })).toBeInTheDocument();
    const pellicule = within(apercu.getByRole("list", { name: "Vos séquences sous licence" }));
    expect(pellicule.getByRole("link", { name: /Premier hiver à Montréal/ })).toHaveAttribute("href", "/sequences/s1");
    expect(apercu.getByRole("link", { name: "Trouver une séquence" })).toHaveAttribute("href", "/recherche");
  });

  it("demandes éducation : en attente, refusée avec la raison et un nouveau justificatif", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    await ouvrirOnglet(/Demandes éducation/);
    const section = within(await screen.findByRole("region", { name: "Mes demandes de licence éducation" }));
    expect(await section.findByText("En attente")).toBeInTheDocument();
    expect(section.getByText("Refusée")).toBeInTheDocument();
    expect(section.getByText("Le document a expiré.")).toBeInTheDocument();
    expect(section.getByRole("link", { name: "Envoyer un autre justificatif" })).toHaveAttribute("href", "/sequences/s3/licence");
  });

  it("factures en PDF, paiement annoncé comme simulé", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    await ouvrirOnglet(/Factures/);
    const section = within(await screen.findByRole("region", { name: "Mes factures" }));
    expect(await section.findByText("90 DT")).toBeInTheDocument();
    expect(section.getByRole("link", { name: /PDF/ })).toHaveAttribute("href", "/api/licences/l1/facture.pdf");
    expect(section.getByText(/Paiements simulés pour la démo/)).toBeInTheDocument();
  });

  it("favoris : seulement les séquences encore visibles", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    await ouvrirOnglet(/Favoris/);
    expect(await screen.findByRole("link", { name: "Chants de femmes" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("tout vide : phrases utiles", async () => {
    fausseApi(true);
    render(<PageMonEspaceClient />);
    expect(await screen.findByText(/Vous n'avez pas encore de licence/)).toBeInTheDocument();
    await ouvrirOnglet(/Demandes éducation/);
    expect(screen.getByText(/Aucune demande/)).toBeInTheDocument();
    await ouvrirOnglet(/Favoris/);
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

  it("le menu du compte ouvre les bons onglets", () => {
    expect(ENTREES_MENU_COMPTE.find((e) => e.libelle === "Mes licences")?.href).toBe("/mon-espace?onglet=licences");
    expect(ENTREES_MENU_COMPTE.find((e) => e.libelle === "Mes demandes")?.href).toBe("/mon-espace?onglet=demandes");
    expect(ENTREES_MENU_COMPTE.find((e) => e.libelle === "Mes factures")?.href).toBe("/mon-espace?onglet=factures");
    expect(ENTREES_MENU_COMPTE.find((e) => e.libelle === "Mes favoris")?.href).toBe("/mon-espace?onglet=favoris");
  });

  it("onglets : un seul panneau à la fois, avec le nombre d'éléments de chaque onglet", async () => {
    fausseApi();
    render(<PageMonEspaceClient />);
    const licences = await screen.findByRole("tab", { name: /Licences/ });
    expect(licences).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("region", { name: "Mes factures" })).not.toBeInTheDocument();
    await ouvrirOnglet(/Factures/);
    expect(screen.getByRole("tab", { name: /Factures/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("region", { name: "Mes licences" })).not.toBeInTheDocument();
  });
});
