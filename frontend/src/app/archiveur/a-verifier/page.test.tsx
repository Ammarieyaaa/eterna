/** « À vérifier » : avancement de chaque archive et reprise à la bonne étape. */

import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageAVerifierClient, reprise } from "./PageAVerifierClient";

const ETAPES = [
  { etape: "sequences", libelle: "Séquences", requise: true, validee: true, detail: null },
  { etape: "transcription", libelle: "Transcription", requise: true, validee: false, detail: null },
  { etape: "titres", libelle: "Titres et descriptions", requise: true, validee: false, detail: null },
  { etape: "prix", libelle: "Prix", requise: true, validee: false, detail: null },
];

function fausseApi(archives: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) => {
      const u = String(url);
      if (u.endsWith("/archives")) return Promise.resolve(Response.json(archives));
      if (u.endsWith("/verification")) return Promise.resolve(Response.json({ etapes: ETAPES, signature_possible: false }));
      if (u.endsWith("/sequences")) return Promise.resolve(Response.json([{}, {}, {}]));
      return Promise.resolve(new Response("{}", { status: 404 }));
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("À vérifier", () => {
  it("reprend à la première étape avec écran non validée, sinon à la signature", () => {
    expect(reprise("a1", ETAPES)).toBe("/archiveur/archives/a1/verifier/titres");
    expect(reprise("a1", ETAPES.map((e) => ({ ...e, validee: true })))).toBe("/archiveur/archives/a1/verifier/signer");
  });

  it("liste les archives prêtes avec leur avancement", async () => {
    fausseApi([
      { id: "a1", titre: "Médina de Tunis, 1990", annee: 1990, lieu: "Tunis", statut: "a_verifier" },
      { id: "a2", titre: "Déjà publiée", annee: null, lieu: null, statut: "publiee" },
    ]);
    render(<PageAVerifierClient />);
    expect(await screen.findByRole("heading", { name: "Médina de Tunis, 1990" })).toBeInTheDocument();
    expect(screen.queryByText("Déjà publiée")).not.toBeInTheDocument();
    expect(screen.getByText("Tunis, 1990, 3 séquences")).toBeInTheDocument();
    expect(screen.getByText("1 étape validée sur 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continuer la vérification/ })).toHaveAttribute(
      "href",
      "/archiveur/archives/a1/verifier/titres",
    );
  });

  it("état vide : invite à déposer une archive", async () => {
    fausseApi([]);
    render(<PageAVerifierClient />);
    expect(await screen.findByText(/Rien à vérifier pour l'instant/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Déposer une archive" })).toHaveAttribute("href", "/archiveur/deposer");
  });
});
