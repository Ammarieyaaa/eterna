/** B6 · Licence obtenue : phrase, documents PDF, e-mail annoncé comme simulé, états. */

import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageConfirmationClient } from "./PageConfirmationClient";

const LICENCE = {
  id: "lic-1",
  numero: "ETR-2026-00042",
  sequence_id: "s1",
  usage: "documentaire",
  statut: "active",
  prix_millimes: 90000,
  part_archiveur_millimes: 63000,
  part_eterna_millimes: 27000,
  territoire: "monde entier",
  debut: "2026-11-18T10:00:00+00:00",
  fin: "2028-11-18T10:00:00+00:00",
  cree_le: "2026-11-18T10:00:00+00:00",
  sequence_titre: "Premier hiver à Montréal",
  facture_numero: "F-2026-00042",
};

function repondre(corps: unknown, statut = 200) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(corps, { status: statut })));
}

afterEach(() => vi.unstubAllGlobals());

describe("B6 · licence obtenue", () => {
  it("dit ce que la licence permet, jusqu'à quand", async () => {
    repondre(LICENCE);
    render(<PageConfirmationClient licenceId="lic-1" courriel="nadia.benali@exemple.org" />);
    expect(await screen.findByRole("heading", { name: "Licence obtenue" })).toBeInTheDocument();
    expect(
      screen.getByText("Vous pouvez utiliser « Premier hiver à Montréal » dans un documentaire jusqu'au 18 novembre 2028."),
    ).toBeInTheDocument();
  });

  it("attestation et facture en PDF depuis l'API", async () => {
    repondre(LICENCE);
    render(<PageConfirmationClient licenceId="lic-1" />);
    expect(await screen.findByText("Attestation de licence n° ETR-2026-00042 (PDF)")).toBeInTheDocument();
    expect(screen.getByText("Facture n° F-2026-00042 (PDF)")).toBeInTheDocument();
    const liens = screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.endsWith(".pdf"));
    expect(liens[0]).toHaveAttribute("href", "/api/licences/lic-1/attestation.pdf");
    expect(liens[1]).toHaveAttribute("href", "/api/licences/lic-1/facture.pdf");
  });

  it("« Télécharger la vidéo » mène à B7, e-mail annoncé comme simulé", async () => {
    repondre(LICENCE);
    render(<PageConfirmationClient licenceId="lic-1" courriel="nadia.benali@exemple.org" />);
    expect(await screen.findByRole("link", { name: "Télécharger la vidéo" })).toHaveAttribute("href", "/licences/lic-1/telechargement");
    expect(screen.getByText(/Eterna n'envoie pas encore cette attestation par e-mail à nadia.benali@exemple.org/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir mes licences" })).toHaveAttribute("href", "/mon-espace");
    expect(screen.getByRole("link", { name: "Retour à la recherche" })).toHaveAttribute("href", "/recherche");
  });

  it("licence pas encore active : le dit, sans rien proposer à télécharger", async () => {
    repondre({ ...LICENCE, statut: "en_attente", facture_numero: null });
    render(<PageConfirmationClient licenceId="lic-1" />);
    expect(await screen.findByText(/le paiement n'a pas été confirmé/)).toBeInTheDocument();
    expect(screen.queryByText(/Attestation de licence/)).not.toBeInTheDocument();
  });

  it("licence d'un autre compte : introuvable, avec « Réessayer »", async () => {
    repondre({ detail: "Accès interdit." }, 403);
    render(<PageConfirmationClient licenceId="lic-1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cette licence est introuvable dans votre compte.");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});
