/** D2 · Demandes de licence éducation : onglets, examen, vérifications, refus motivé, décision. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import fr from "../../../../messages/fr.json";
import { PageEducationClient, VERIFICATIONS, type DemandeAdmin } from "./PageEducationClient";

const DEMANDE: DemandeAdmin = {
  id: "d1",
  sequence_id: "s1",
  sequence_titre: "Premier hiver à Montréal",
  createur: "Nadia Benali",
  courriel: "nadia.benali@exemple.org",
  etablissement: "Université de Tunis",
  statut_personne: "Enseignante",
  projet: "Histoire contemporaine, 2e année",
  decision: "en_attente",
  motif_refus: null,
  cree_le: "2026-11-17T22:05:00+00:00",
  decide_le: null,
  a_justificatif: true,
};

function fausseApi(demandes: DemandeAdmin[] = [DEMANDE]) {
  const envois: Array<{ url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      if (init?.method === "POST") {
        envois.push({ url: u, corps: JSON.parse(String(init.body)) });
        return Promise.resolve(Response.json({}));
      }
      if (u.includes("/admin/education/d1")) return Promise.resolve(Response.json({ ...DEMANDE, justificatif: "http://minio/lien-signe" }));
      if (u.includes("decision=en_attente")) return Promise.resolve(Response.json(demandes));
      return Promise.resolve(Response.json([]));
    }),
  );
  return envois;
}

afterEach(() => vi.unstubAllGlobals());

describe("D2 · demandes éducation", () => {
  it("liste à examiner et panneau d'examen avec le justificatif", async () => {
    fausseApi();
    render(<PageEducationClient />);
    expect(await screen.findByRole("heading", { name: "Nadia Benali" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "À examiner (1)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Histoire contemporaine, 2e année")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Ouvrir en grand" })).toHaveAttribute("href", "http://minio/lien-signe");
    expect(screen.getByText(/aucun e-mail n'est envoyé/)).toBeInTheDocument();
  });

  it("accepter seulement après les trois vérifications", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageEducationClient />);
    const accepter = await screen.findByRole("button", { name: "Accepter" });
    expect(accepter).toBeDisabled();
    for (const v of VERIFICATIONS) await u.click(screen.getByLabelText(fr.admin_education.verifications[v]));
    expect(accepter).toBeEnabled();
    await u.click(accepter);
    await waitFor(() => expect(envois).toEqual([{ url: "/api/admin/education/d1/decision", corps: { decision: "accepter" } }]));
  });

  it("refuser exige une raison, envoyée avec la décision", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageEducationClient />);
    const refuser = await screen.findByRole("button", { name: "Refuser" });
    expect(refuser).toBeDisabled();
    await u.type(screen.getByLabelText("Raison en cas de refus"), "Le document a expiré.");
    await u.click(refuser);
    await waitFor(() =>
      expect(envois[0]).toEqual({ url: "/api/admin/education/d1/decision", corps: { decision: "refuser", motif: "Le document a expiré." } }),
    );
  });

  it("aucune demande : phrase utile ; autre onglet chargé à la demande", async () => {
    fausseApi([]);
    const u = userEvent.setup();
    render(<PageEducationClient />);
    expect(await screen.findByText("Aucune demande à examiner. Tout est à jour.")).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Refusées" }));
    expect(await screen.findByText("Aucune demande dans cette liste.")).toBeInTheDocument();
  });

  it("erreur : « Réessayer »", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    render(<PageEducationClient />);
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
