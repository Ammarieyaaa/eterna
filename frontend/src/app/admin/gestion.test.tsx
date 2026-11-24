/** D1, D3, D5, D6 : tableau de bord, archiveurs, finances, journal de l'équipe Eterna. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageArchiveursClient } from "./archiveurs/PageArchiveursClient";
import { PageFinancesClient } from "./finances/PageFinancesClient";
import { PageJournalClient } from "./journal/PageJournalClient";
import { PageTableauAdminClient } from "./PageTableauAdminClient";

type Routes = Record<string, (corps: unknown, methode: string) => unknown>;

function fausseApi(routes: Routes) {
  const appels: Array<{ url: string; methode: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const methode = init?.method ?? "GET";
      const corps = init?.body ? JSON.parse(String(init.body)) : undefined;
      appels.push({ url: String(url), methode, corps });
      const cle = Object.keys(routes).find((r) => String(url).startsWith(r));
      return Promise.resolve(cle ? Response.json(routes[cle]!(corps, methode)) : new Response("{}", { status: 404 }));
    }),
  );
  return appels;
}

afterEach(() => vi.unstubAllGlobals());

describe("D1 · tableau de bord", () => {
  it("affiche les chiffres, ce qui attend une décision, les messages et l'activité lisible", async () => {
    const appels = fausseApi({
      "/api/admin/resume": () => ({
        licences_du_mois: 108,
        ventes_du_mois_millimes: 9900000,
        part_eterna_du_mois_millimes: 2970000,
        en_attente: { education: 3, retraits: 1, signalements: 0, messages: 1, archiveurs: 2 },
      }),
      "/api/admin/tableau": () => ({
        periode: "2026-11",
        archiveurs_actifs: 27,
        nouveaux_archiveurs_mois: 3,
        sequences_publiees: 4812,
        licences_gratuites_mois: 38,
        virements_a_verser: { archiveurs: 27, montant_millimes: 6930000 },
        activite: [{ horodatage: "2026-11-18T13:32:00Z", action: "archive.signature", acteur: "Amel Haddad, Fonds", objet_type: "archive" }],
      }),
      "/api/comptes/moi": () => ({ nom: "Ines Trabelsi" }),
      "/api/admin/messages/m1/traite": () => ({}),
      "/api/admin/messages": () => [
        { id: "m1", nom: "Leïla", email: "leila@exemple.org", sujet: "archives", message: "Bonjour", statut: "nouveau", cree_le: "2026-11-18T10:00:00Z" },
      ],
    });
    const u = userEvent.setup();
    render(<PageTableauAdminClient />);
    expect(await screen.findByText("2 970 DT")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Bonjour, Ines Trabelsi" })).toBeInTheDocument();
    expect(screen.getByText("146")).toBeInTheDocument();
    expect(screen.getByText("Urgent")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Traiter" })).toHaveAttribute("href", "/admin/signalements");
    expect(screen.getByRole("link", { name: "Vérifier" })).toHaveAttribute("href", "/admin/archiveurs");
    expect(screen.getByText("Virements du 1er décembre")).toBeInTheDocument();
    expect(screen.getByText("Archive signée et publiée")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Marquer comme traité" }));
    await waitFor(() => expect(appels.some((a) => a.url === "/api/admin/messages/m1/traite" && a.methode === "POST")).toBe(true));
  });
});

describe("D1 · graphiques", () => {
  it("licences des 30 derniers jours, usages, partage du mois et catalogue", async () => {
    const jours = Array.from({ length: 30 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 9, 22 + i)).toISOString().slice(0, 10),
      licences: i === 29 ? 2 : 0,
      montant_millimes: i === 29 ? 90000 : 0,
    }));
    fausseApi({
      "/api/admin/resume": () => ({
        licences_du_mois: 2,
        ventes_du_mois_millimes: 180000,
        part_eterna_du_mois_millimes: 54000,
        en_attente: { education: 0, retraits: 0, signalements: 0 },
      }),
      "/api/admin/tableau": () => ({
        periode: "2026-11",
        archiveurs_actifs: 1,
        nouveaux_archiveurs_mois: 1,
        sequences_publiees: 2,
        licences_gratuites_mois: 1,
        virements_a_verser: { archiveurs: 0, montant_millimes: 0 },
        activite: [],
      }),
      "/api/admin/messages": () => [],
      "/api/admin/statistiques": () => ({
        jours,
        usages: { documentaire: 2, education: 1 },
        sequences: { publiee: 2, brouillon: 14, bloquee: 1 },
        archives: { a_verifier: 3 },
        secondes_archives: 5400,
        langues: [{ code: "fr", archives: 2 }],
      }),
    });
    render(<PageTableauAdminClient />);
    expect(await screen.findByRole("heading", { name: "Licences des 30 derniers jours" })).toBeInTheDocument();
    expect(screen.getByText("90 DT")).toBeInTheDocument(); // encaissés sur 30 jours
    expect(screen.getByRole("table", { name: /Licences actives créées par jour/ }).querySelectorAll("tbody tr")).toHaveLength(30);
    expect(screen.getByRole("list", { name: "Licences actives par usage" })).toHaveTextContent("Réseaux sociaux0");
    expect(screen.getByRole("img", { name: /126 DT pour les archiveurs, 54 DT pour Eterna/ })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Séquences par statut" })).toHaveTextContent("En vérification par leur archiveur14");
    expect(screen.getByText("1,5 h")).toBeInTheDocument();
  });
});

describe("D3 · nouveaux archiveurs", () => {
  const archiveur = {
    id: "a1",
    organisation: "Archives de la corniche",
    nom: "Leïla",
    email: "leila@exemple.org",
    cree_le: "2026-11-16T10:00:00Z",
    statut: "a_verifier",
    motif: null,
    verifie_le: null,
    verifie_par: null,
    document: "https://minio/doc.pdf",
    archives: 0,
  };

  it("valide un compte et exige un motif pour refuser", async () => {
    const appels = fausseApi({
      "/api/admin/archiveurs/a1/decision": () => ({}),
      "/api/admin/archiveurs": () => ({ a_verifier: [archiveur], traites: [] }),
    });
    const u = userEvent.setup();
    render(<PageArchiveursClient />);
    expect(await screen.findByText("Archives de la corniche")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir le document" })).toHaveAttribute("href", "https://minio/doc.pdf");
    await u.click(screen.getByRole("button", { name: "Refuser" }));
    expect(screen.getByRole("button", { name: "Confirmer le refus" })).toBeDisabled();
    await u.click(screen.getByRole("button", { name: /Valider/ }));
    await waitFor(() =>
      expect(appels.find((a) => a.methode === "POST")?.corps).toEqual({ decision: "valider" }),
    );
  });
});

describe("D5 · finances", () => {
  it("affiche les parts, les virements et lance les virements prêts", async () => {
    const appels = fausseApi({
      "/api/admin/virements": () => ({ virements: 1, simule: true }),
      "/api/admin/finances": () => ({
        periode: "2026-11",
        mode_demo: true,
        licences_payantes: { nombre: 2, montant_millimes: 130000 },
        part_archiveurs_millimes: 91000,
        part_eterna_millimes: 39000,
        remboursements: { nombre: 0, montant_millimes: 0 },
        virements: [
          { archiveur_id: "a1", archiveur: "Fonds Mémoire du Sud", licences: 2, montant_millimes: 91000, rib_fin: "4821", statut: "pret" },
          { archiveur_id: "a2", archiveur: "Corniche", licences: 1, montant_millimes: 28000, rib_fin: null, statut: "compte_manquant" },
        ],
        remboursements_lignes: [],
      }),
    });
    const u = userEvent.setup();
    render(<PageFinancesClient />);
    expect(await screen.findByText("Virements du 1er décembre")).toBeInTheDocument();
    expect(screen.getByText("RIB se terminant par 4821")).toBeInTheDocument();
    expect(screen.getByText("Compte manquant")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Exporter le relevé" })).toHaveAttribute("href", "/api/admin/finances.csv?periode=2026-11");
    await u.click(screen.getByRole("button", { name: "Lancer les virements" }));
    expect(await screen.findByText(/1 virement enregistré/)).toBeInTheDocument();
    expect(appels.find((a) => a.url === "/api/admin/virements")?.corps).toEqual({ periode: "2026-11" });
  });
});

describe("D6 · journal", () => {
  it("filtre par catégorie, montre la chaîne vérifiée et des phrases lisibles", async () => {
    const appels = fausseApi({
      "/api/admin/journal/lignes": () => ({
        page: 1,
        suite: false,
        chaine_intacte: true,
        lignes: [
          {
            id: 7,
            horodatage: "2026-11-18T07:02:00Z",
            action: "connexion.equipe",
            acteur: "Ines, équipe Eterna",
            objet_type: "utilisateur",
            objet_id: "u1",
            details: {},
          },
        ],
      }),
    });
    const u = userEvent.setup();
    render(<PageJournalClient />);
    expect(await screen.findByText("Connexion de l'équipe (mot de passe)")).toBeInTheDocument();
    expect(screen.getByText(/Chaîne d'empreintes vérifiée/)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Connexions" }));
    await waitFor(() => expect(appels.some((a) => a.url.includes("categorie=connexions"))).toBe(true));
    expect(screen.getByRole("link", { name: "Exporter" })).toHaveAttribute("href", "/api/admin/journal.csv?categorie=connexions");
  });
});
