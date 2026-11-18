/** D4 · Signalements et retraits : retrait urgent en premier, examen, confirmation, décisions. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageSignalementsClient, type Retrait, type SignalementAdmin } from "./PageSignalementsClient";

const RETRAIT: Retrait = {
  id: "r1",
  sequence_id: "s1",
  sequence_titre: "Le café du coin",
  qui: "personne",
  moment: "de 0:08 à 0:15",
  message: "Je n'ai jamais donné mon accord.",
  a_piece_identite: true,
  statut: "a_decider",
  cree_le: "2026-11-18T08:12:00+00:00",
  licences_suspendues: 1,
};
const SIGNALEMENT: SignalementAdmin = {
  id: "g1",
  sequence_id: "s2",
  sequence_titre: "Chants de femmes",
  type: "sous_titres",
  message: "Faute ligne 2",
  statut: "ouvert",
  cree_le: "2026-11-17T08:00:00+00:00",
};

function fausseApi(retraits = [RETRAIT], signalements = [SIGNALEMENT]) {
  const envois: Array<{ url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        envois.push({ url: String(url), corps: JSON.parse(String(init.body)) });
        return Promise.resolve(Response.json({}));
      }
      return Promise.resolve(Response.json({ retraits, signalements }));
    }),
  );
  return envois;
}

afterEach(() => vi.unstubAllGlobals());

describe("D4 · signalements et retraits", () => {
  it("à traiter : le retrait urgent en premier, avec la séquence déjà bloquée", async () => {
    fausseApi();
    render(<PageSignalementsClient />);
    expect(await screen.findByRole("button", { name: "À traiter (2)" })).toBeInTheDocument();
    const lignes = screen.getAllByRole("row").slice(1);
    expect(lignes[0]).toHaveTextContent("Demande de retrait");
    expect(lignes[0]).toHaveTextContent("Urgent");
    expect(screen.getByText("Séquence bloquée", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("« Je n'ai jamais donné mon accord. »")).toBeInTheDocument();
    expect(screen.getByText("Inscrit au journal (pas d'e-mail en démo)")).toBeInTheDocument();
  });

  it("retirer : motif, vérifications et confirmation obligatoires", async () => {
    const envois = fausseApi();
    const confirmer = vi.fn<(message: string) => boolean>(() => true);
    vi.stubGlobal("confirm", confirmer);
    const u = userEvent.setup();
    render(<PageSignalementsClient />);
    const retirer = await screen.findByRole("button", { name: "Retirer définitivement" });
    expect(retirer).toBeDisabled();
    await u.type(screen.getByLabelText("Motif de la décision (inscrit au journal)"), "Personne identifiée.");
    expect(retirer).toBeDisabled();
    await u.click(screen.getByLabelText("Identité de la personne vérifiée"));
    await u.click(screen.getByLabelText("Aucun accord signé trouvé chez l'archiveur"));
    await u.click(retirer);
    expect(confirmer.mock.calls[0]?.[0]).toMatch(/1 licence\(s\) en cours seront annulées et remboursées/);
    await waitFor(() =>
      expect(envois).toEqual([{ url: "/api/admin/retraits/r1/decision", corps: { decision: "retirer", motif: "Personne identifiée." } }]),
    );
  });

  it("rétablir avec un motif", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageSignalementsClient />);
    await u.type(await screen.findByLabelText("Motif de la décision (inscrit au journal)"), "Accord signé trouvé.");
    await u.click(screen.getByRole("button", { name: "Rétablir la séquence" }));
    await waitFor(() => expect(envois[0]?.corps).toEqual({ decision: "retablir", motif: "Accord signé trouvé." }));
  });

  it("signalement de sous-titres : ne bloque pas, se traite", async () => {
    const envois = fausseApi([]);
    const u = userEvent.setup();
    render(<PageSignalementsClient />);
    await u.click(await screen.findByRole("button", { name: "Sous-titres" }));
    expect(screen.getByText("Un signalement ne bloque pas la séquence.")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Marquer comme traité" }));
    await waitFor(() => expect(envois[0]).toEqual({ url: "/api/admin/signalements/g1/decision", corps: { decision: "traite" } }));
  });

  it("rien à traiter : phrase utile", async () => {
    fausseApi([], []);
    render(<PageSignalementsClient />);
    expect(await screen.findByText("Rien à traiter. Tout est à jour.")).toBeInTheDocument();
  });
});
