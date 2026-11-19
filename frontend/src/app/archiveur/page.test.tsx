/** C1 · Tableau de bord : indicateurs de l'API, archives en préparation, séquences à vérifier, états. */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { heures, TableauDeBordClient } from "./TableauDeBordClient";

const RESUME = {
  secondes_archives: 151200,
  secondes_archives_semaine: 21600,
  sequences_publiees: 318,
  sequences_publiees_semaine: 12,
  sequences_a_verifier: 2,
  revenus_mois_millimes: 1260000,
  part_archiveur_pourcent: 70,
};

const ARCHIVES = [
  { id: "a1", titre: "Souk el Attarine, 1985", annee: 1985, lieu: "Tunis", langues: ["derja"], statut: "en_preparation", duree_s: 4320 },
  { id: "a2", titre: "Médina de Tunis, 1990", annee: 1990, lieu: "Tunis", langues: ["derja"], statut: "a_verifier", duree_s: 600 },
  { id: "a3", titre: "Archive publiée", annee: null, lieu: null, langues: [], statut: "publiee", duree_s: 60 },
];

function fausseApi(archives = ARCHIVES, preparation: unknown = { progression: 64 }) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) => {
      const u = String(url);
      if (u.endsWith("/comptes/moi")) return Promise.resolve(Response.json({ nom: "Amel Haddad", organisation: "Fonds Mémoire du Sud" }));
      if (u.endsWith("/archiveur/resume")) return Promise.resolve(Response.json(RESUME));
      if (u.endsWith("/archives")) return Promise.resolve(Response.json(archives));
      if (u.endsWith("/a1/preparation")) return Promise.resolve(Response.json(preparation));
      if (u.endsWith("/a2/sequences"))
        return Promise.resolve(
          Response.json([
            { id: "s1", numero: 1, titre: "L'ouverture du souk à l'aube", debut_s: 42, fin_s: 80 },
            { id: "s2", numero: 2, titre: null, debut_s: 195, fin_s: 219 },
          ]),
        );
      return Promise.resolve(new Response("{}", { status: 404 }));
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("C1 · tableau de bord", () => {
  it("une préparation interrompue le dit, avec son message et un lien pour relancer", async () => {
    fausseApi(ARCHIVES, {
      progression: 25,
      etapes: [{ statut: "echouee", message: "Transcription : échec (modèle absent)." }],
    });
    render(<TableauDeBordClient />);
    const lien = await screen.findByRole("link", { name: "Préparation interrompue : voir et relancer" });
    expect(lien).toHaveAttribute("href", "/archiveur/archives/a1/preparation");
    // Phrase lisible seulement : le détail technique reste sur la page de préparation.
    expect(screen.getByText("Transcription : échec")).toBeInTheDocument();
    expect(screen.queryByText(/modèle absent/)).not.toBeInTheDocument();
    expect(screen.queryByText(/En préparation, 25 %/)).not.toBeInTheDocument();
  });

  it("salue l'organisation et affiche les indicateurs de l'API", async () => {
    fausseApi();
    render(<TableauDeBordClient />);
    expect(await screen.findByRole("heading", { name: "Bonjour, Fonds Mémoire du Sud" })).toBeInTheDocument();
    expect(screen.getByText("42 h")).toBeInTheDocument();
    expect(screen.getByText("+6 h cette semaine")).toBeInTheDocument();
    expect(screen.getByText("318")).toBeInTheDocument();
    expect(screen.getByText("dont 12 cette semaine")).toBeInTheDocument();
    expect(screen.getByText("1260 DT")).toBeInTheDocument();
    expect(screen.getByText("70 % de chaque licence")).toBeInTheDocument();
  });

  it("archives en préparation avec leur avancement, séquences prêtes à vérifier", async () => {
    fausseApi();
    render(<TableauDeBordClient />);
    expect(await screen.findByText("En préparation, 64 %")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Préparation de Souk el Attarine, 1985" })).toHaveAttribute("aria-valuenow", "64");
    expect(screen.getByText("L'ouverture du souk à l'aube")).toBeInTheDocument();
    expect(screen.getByText("Séquence 2")).toBeInTheDocument();
    expect(screen.getAllByText("Non relu")).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: /Vérifier/ })[0]).toHaveAttribute("href", "/archiveur/archives/a2/verifier/sequences");
    expect(screen.getByText("Rien n'est publié sans votre validation.")).toBeInTheDocument();
    expect(screen.queryByText("Archive publiée")).not.toBeInTheDocument();
  });

  it("rien en cours : phrases utiles", async () => {
    fausseApi([]);
    render(<TableauDeBordClient />);
    expect(await screen.findByText(/Aucune archive en préparation/)).toBeInTheDocument();
    expect(screen.getByText("Rien à vérifier pour l'instant.")).toBeInTheDocument();
  });

  it("erreur : message et « Réessayer »", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    render(<TableauDeBordClient />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fausseApi();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("318")).toBeInTheDocument();
  });

  it("heures lisibles", () => {
    expect(heures(1800)).toBe("30 min");
    expect(heures(3600)).toBe("1 h");
    expect(heures(5400)).toBe("1,5 h");
  });
});
