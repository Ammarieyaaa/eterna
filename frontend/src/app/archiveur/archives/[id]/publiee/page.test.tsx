/** C11 · Archive publiée : compte, preuve de signature, séquences bloquées, états. */

import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/publiee",
}));

import {
  urlVoirSurLeSite,
  useTextesAttestation,
  type Attestation,
  type SequenceBloquee,
} from "@/lib/attestation";
import { PagePublieeClient } from "./PagePublieeClient";

const EMPREINTE = "9f2c4be1a07d83650c1e5a9b7d4f20386e1ab5c3d92f47e08b6a1c5d3e7f9a02";

const BLOQUEE = (n: number, description: string | null = "Client du café"): SequenceBloquee => ({
  id: `b${n}`,
  numero: n,
  titre: `Séquence ${n}`,
  motif: "accord manquant",
  accords_manquants: [{ description, statut: "manquant" }],
});

const ATTESTATION: Attestation = {
  attestation_id: "att1",
  archive: { id: "a1", titre: "Médina de Tunis, 1990" },
  nom_complet: "Amel Haddad",
  signe_le: "2026-11-18T13:32:00+00:00",
  empreinte_sha256: EMPREINTE,
  intacte: true,
  sequences_publiees: 10,
  sequences_bloquees: [BLOQUEE(3), BLOQUEE(7)],
};

function repondre(corps: unknown, statut = 200) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } }),
  );
}

afterEach(() => vi.unstubAllGlobals());

/** Les textes de l'attestation, en français (langue des tests). */
function textes() {
  return renderHook(() => useTextesAttestation()).result.current;
}

describe("fonctions d'affichage", () => {
  it("date de signature en français, à l'heure de Tunis", () => {
    expect(textes().dateSignature("2026-11-18T13:32:00+00:00")).toBe("18 novembre 2026 à 14 h 32");
    expect(textes().dateSignature("n'importe quoi")).toBe("n'importe quoi");
  });

  it("titre au singulier, au pluriel et sans séquence", () => {
    expect(textes().titreSequences(10)).toBe("10 séquences publiées");
    expect(textes().titreSequences(1)).toBe("1 séquence publiée");
    expect(textes().titreSequences(0)).toBe("Aucune séquence publiée");
  });

  it("phrase des séquences bloquées", () => {
    expect(textes().phraseBloquees([BLOQUEE(3), BLOQUEE(7)])).toBe(
      "2 séquences restent bloquées tant que l'accord de « Client du café » manque.",
    );
    expect(textes().phraseBloquees([BLOQUEE(3)])).toBe("1 séquence reste bloquée tant que l'accord de « Client du café » manque.");
    expect(textes().phraseBloquees([BLOQUEE(3, "Vendeuse"), BLOQUEE(7)])).toBe(
      "2 séquences restent bloquées tant que l'accord des personnes filmées manque.",
    );
    expect(textes().phraseBloquees([{ ...BLOQUEE(3), motif: "retrait demandé" }])).toBe("1 séquence est bloquée.");
  });

  it("détail d'une séquence bloquée", () => {
    expect(textes().detailBloquee(BLOQUEE(3))).toBe("Séquence 3 · Séquence 3 : accord manquant (Client du café)");
    expect(textes().detailBloquee({ id: "x", numero: 2, titre: null, motif: null, accords_manquants: [] })).toBe(
      "Séquence 2 : bloquée",
    );
  });

  it("« Voir sur le site » ouvre B2 sur cette archive", () => {
    expect(urlVoirSurLeSite({ id: "a1", titre: "Médina de Tunis, 1990" })).toBe(
      "/recherche?q=M%C3%A9dina+de+Tunis%2C+1990&archive=a1",
    );
  });
});

describe("C11 · archive publiée", () => {
  it("affiche le nombre, la signature, l'empreinte et le PDF", async () => {
    const fetch = repondre(ATTESTATION);
    vi.stubGlobal("fetch", fetch);
    render(<PagePublieeClient archiveId="a1" />);

    expect(await screen.findByRole("heading", { name: "10 séquences publiées" })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/archives/a1/attestation", expect.anything());
    expect(screen.getByText("« Médina de Tunis, 1990 » est maintenant visible sur Eterna.")).toBeInTheDocument();
    expect(screen.getByText("Signée par").nextSibling).toHaveTextContent("Amel Haddad");
    expect(screen.getByText("Le").nextSibling).toHaveTextContent("18 novembre 2026 à 14 h 32");
    expect(screen.getByTestId("empreinte")).toHaveTextContent(EMPREINTE);
    expect(screen.getByRole("link", { name: "Télécharger (PDF)" })).toHaveAttribute(
      "href",
      "/api/archives/a1/attestation.pdf",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("séquences bloquées : phrase, liste, et lien pour ajouter l'accord", async () => {
    vi.stubGlobal("fetch", repondre(ATTESTATION));
    render(<PagePublieeClient archiveId="a1" />);

    const bandeau = await screen.findByRole("region", { name: "Séquences bloquées" });
    expect(bandeau).toHaveTextContent("2 séquences restent bloquées tant que l'accord de « Client du café » manque.");
    expect(bandeau).toHaveTextContent("Séquence 3 · Séquence 3 : accord manquant (Client du café)");
    expect(bandeau).toHaveTextContent("Séquence 7 · Séquence 7 : accord manquant (Client du café)");
    expect(screen.getByRole("link", { name: "Ajouter l'accord" })).toHaveAttribute(
      "href",
      "/archiveur/archives/a1/verifier/droits",
    );
  });

  it("aucune séquence bloquée : pas de bandeau", async () => {
    vi.stubGlobal("fetch", repondre({ ...ATTESTATION, sequences_bloquees: [] }));
    render(<PagePublieeClient archiveId="a1" />);
    await screen.findByRole("heading", { name: "10 séquences publiées" });
    expect(screen.queryByRole("region", { name: "Séquences bloquées" })).not.toBeInTheDocument();
  });

  it("« Voir sur le site » (B2 filtré sur l'archive) et retour au tableau de bord", async () => {
    vi.stubGlobal("fetch", repondre(ATTESTATION));
    render(<PagePublieeClient archiveId="a1" />);

    expect(await screen.findByRole("link", { name: "Voir sur le site" })).toHaveAttribute(
      "href",
      "/recherche?q=M%C3%A9dina+de+Tunis%2C+1990&archive=a1",
    );
    expect(screen.getByRole("link", { name: "Retour au tableau de bord" })).toHaveAttribute("href", "/archiveur");
  });

  it("empreinte qui ne correspond plus : alerte (règle 12)", async () => {
    vi.stubGlobal("fetch", repondre({ ...ATTESTATION, intacte: false }));
    render(<PagePublieeClient archiveId="a1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("L'empreinte ne correspond plus à ce qui a été signé.");
  });

  it("vide : aucune séquence en ligne, pas de « Voir sur le site »", async () => {
    vi.stubGlobal("fetch", repondre({ ...ATTESTATION, sequences_publiees: 0, sequences_bloquees: [BLOQUEE(1)] }));
    render(<PagePublieeClient archiveId="a1" />);

    expect(await screen.findByRole("heading", { name: "Aucune séquence publiée" })).toBeInTheDocument();
    expect(screen.getByText("« Médina de Tunis, 1990 » n'a aucune séquence en ligne pour l'instant.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Voir sur le site" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Retour au tableau de bord" })).toBeInTheDocument();
  });

  it("chargement : blocs gris accessibles", () => {
    vi.stubGlobal("fetch", vi.fn().mockReturnValue(new Promise(() => {})));
    render(<PagePublieeClient archiveId="a1" />);
    expect(screen.getByRole("status", { name: "Chargement de l'archive publiée" })).toBeInTheDocument();
  });

  it("pas encore signée : explication et lien vers la signature", async () => {
    vi.stubGlobal("fetch", repondre({ detail: "Cette archive n'a pas encore été signée." }, 404));
    render(<PagePublieeClient archiveId="a1" />);

    expect(await screen.findByText(/Cette archive n'a pas encore été signée\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Aller à la signature" })).toHaveAttribute(
      "href",
      "/archiveur/archives/a1/verifier/signer",
    );
  });

  it("erreur : message en français et « Réessayer » recharge", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValue(new Response(JSON.stringify(ATTESTATION), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    render(<PagePublieeClient archiveId="a1" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Une erreur est survenue de notre côté.");
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("heading", { name: "10 séquences publiées" })).toBeInTheDocument();
  });

  it("archive d'un autre archiveur (404) : erreur, pas de fuite", async () => {
    vi.stubGlobal("fetch", repondre({ detail: "Archive introuvable" }, 404));
    render(<PagePublieeClient archiveId="a1" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Archive introuvable");
    expect(screen.queryByRole("link", { name: "Aller à la signature" })).not.toBeInTheDocument();
  });
});
