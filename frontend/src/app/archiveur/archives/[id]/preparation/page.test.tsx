/** C4 · Préparation : étapes choisies, erreurs d'étape, rafraîchissement, bouton de vérification. */

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  INTERVALLE_MS,
  PagePreparationClient,
  preparationArretee,
  type Preparation,
} from "./PagePreparationClient";

const ARCHIVE = { id: "a1", titre: "Médina de Tunis, 1990" };

function preparation(statut_archive: string, etapes: Preparation["etapes"]): Preparation {
  return { archive_id: "a1", statut_archive, progression: 50, etapes };
}

const EN_COURS = preparation("en_preparation", [
  { etape: "verification", libelle: "Copie de sécurité vérifiée", statut: "terminee", progression: 100, message: null },
  { etape: "decoupage", libelle: "Découpage en séquences", statut: "terminee", progression: 100, message: "12 séquences trouvées." },
  { etape: "sous_titres", libelle: "Sous-titres traduits", statut: "en_cours", progression: 64, message: null },
  { etape: "prix", libelle: "Prix proposés", statut: "en_attente", progression: 0, message: null },
]);

/** Répond selon l'URL : la fiche de l'archive, puis les préparations successives. */
function api(preparations: Array<Preparation | number>) {
  const suite = [...preparations];
  return vi.fn().mockImplementation((url: string) => {
    if (String(url).endsWith("/preparation")) {
      const p = suite.length > 1 ? suite.shift()! : suite[0];
      if (typeof p === "number") return Promise.resolve(new Response("{}", { status: p }));
      return Promise.resolve(Response.json(p));
    }
    return Promise.resolve(Response.json(ARCHIVE));
  });
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("C4 · préparation", () => {
  it("affiche le titre, le badge et une ligne par étape choisie, avec son statut", async () => {
    vi.stubGlobal("fetch", api([EN_COURS]));
    render(<PagePreparationClient archiveId="a1" />);
    expect(await screen.findByRole("heading", { name: "Médina de Tunis, 1990" })).toBeInTheDocument();
    expect(screen.getByText("En préparation")).toBeInTheDocument();
    const lignes = screen.getAllByRole("listitem");
    expect(lignes).toHaveLength(4); // seules les étapes renvoyées (choisies au dépôt)
    expect(lignes[0]).toHaveTextContent("Votre fichier est gardé tel quel.");
    expect(lignes[0]).toHaveTextContent("Terminé");
    expect(lignes[1]).toHaveTextContent("12 séquences trouvées.");
    // Pas de pourcentage figé : l'étape en cours est annoncée « En cours d'exécution ».
    const barre = screen.getByRole("progressbar", { name: "Sous-titres traduits" });
    expect(barre).not.toHaveAttribute("aria-valuenow");
    expect(barre).toHaveAttribute("aria-valuetext", "En cours d'exécution");
    expect(screen.getByText("En cours d'exécution")).toBeInTheDocument();
    expect(screen.queryByText("0 %")).not.toBeInTheDocument();
    expect(lignes[3]).toHaveTextContent("En attente");
  });

  it("« Commencer la vérification » désactivé tant que la préparation tourne", async () => {
    vi.stubGlobal("fetch", api([EN_COURS]));
    render(<PagePreparationClient archiveId="a1" />);
    const bouton = await screen.findByRole("button", { name: "Commencer la vérification" });
    expect(bouton).toBeDisabled();
    expect(screen.getByText("Disponible quand toutes les étapes sont terminées.")).toBeInTheDocument();
  });

  it("rafraîchit toutes les 3 s, puis s'arrête quand tout est prêt", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fini = preparation("a_verifier", EN_COURS.etapes.map((e) => ({ ...e, statut: "terminee", progression: 100 })));
    const fetch = api([EN_COURS, fini]);
    vi.stubGlobal("fetch", fetch);
    render(<PagePreparationClient archiveId="a1" />);
    await screen.findByText("En préparation");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVALLE_MS);
    });
    const lien = await screen.findByRole("link", { name: "Commencer la vérification" });
    expect(lien).toHaveAttribute("href", "/archiveur/archives/a1/verifier/sequences");

    const appels = fetch.mock.calls.filter(([u]) => String(u).endsWith("/preparation")).length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVALLE_MS * 3);
    });
    expect(fetch.mock.calls.filter(([u]) => String(u).endsWith("/preparation")).length).toBe(appels);
  });

  it("une erreur d'étape s'affiche avec son message", async () => {
    vi.stubGlobal(
      "fetch",
      api([
        preparation("en_preparation", [
          {
            etape: "transcription",
            libelle: "Transcription",
            statut: "echouee",
            progression: 0,
            message: "Transcription : échec (modèle absent).",
          },
        ]),
      ]),
    );
    render(<PagePreparationClient archiveId="a1" />);
    expect(await screen.findByText("Transcription : échec")).toBeInTheDocument();
    // Le détail technique est replié sous « Détail technique ».
    expect(screen.getByText("Détail technique")).toBeInTheDocument();
    expect(screen.getByText("modèle absent")).toBeInTheDocument();
    expect(screen.getByText("Échec")).toBeInTheDocument();
    expect(screen.getByText("Préparation interrompue")).toBeInTheDocument();
  });

  it("« Relancer la préparation » refait seulement les étapes en échec", async () => {
    const echec = preparation("en_preparation", [
      { etape: "audio", libelle: "Son", statut: "terminee", progression: 100, message: null },
      { etape: "transcription", libelle: "Transcription", statut: "echouee", progression: 0, message: "Échec." },
    ]);
    const relancee = preparation("en_preparation", [
      { etape: "audio", libelle: "Son", statut: "terminee", progression: 100, message: null },
      { etape: "transcription", libelle: "Transcription", statut: "en_attente", progression: 0, message: null },
    ]);
    const suite = [echec, relancee];
    const fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/relancer") && init?.method === "POST") return Promise.resolve(Response.json(relancee));
      if (u.endsWith("/preparation")) return Promise.resolve(Response.json(suite.length > 1 ? suite.shift() : suite[0]));
      return Promise.resolve(Response.json(ARCHIVE));
    });
    vi.stubGlobal("fetch", fetch);
    const u = userEvent.setup();
    render(<PagePreparationClient archiveId="a1" />);
    expect(await screen.findByText("Seules les étapes en échec sont refaites ; ce qui est déjà prêt est gardé.")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Relancer la préparation" }));
    expect(fetch).toHaveBeenCalledWith("/api/archives/a1/relancer", expect.objectContaining({ method: "POST" }));
    expect(await screen.findByText("En préparation")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Relancer la préparation" })).not.toBeInTheDocument();
  });

  it("erreur de chargement : message en français et « Réessayer »", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    render(<PagePreparationClient archiveId="a1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Une erreur est survenue de notre côté");
    vi.stubGlobal("fetch", api([EN_COURS]));
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("En préparation")).toBeInTheDocument();
  });

  it("vide : aucune étape demandée", async () => {
    vi.stubGlobal("fetch", api([preparation("en_preparation", [])]));
    render(<PagePreparationClient archiveId="a1" />);
    expect(await screen.findByText("Aucune étape n'a été demandée pour cette archive.")).toBeInTheDocument();
  });

  it("préparation arrêtée : finie ou en erreur", () => {
    expect(preparationArretee(EN_COURS)).toBe(false);
    expect(preparationArretee(preparation("a_verifier", []))).toBe(true);
    expect(
      preparationArretee(
        preparation("en_preparation", [{ etape: "audio", libelle: "", statut: "echouee", progression: 0, message: null }]),
      ),
    ).toBe(true);
  });
});
