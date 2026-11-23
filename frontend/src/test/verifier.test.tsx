/** P-15 · Vérification publique des fiches culturelles en PDF. */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

let code: string | null = null;
vi.mock("next/navigation", () => ({ useSearchParams: () => ({ get: () => code }) }));

import { PageVerifierClient } from "@/app/(site)/verifier/PageVerifierClient";
import { api, ErreurApi } from "@/lib/api";

const DOCUMENT = {
  code: "ETR-FC-11111-22222-33333",
  emis_le: "2026-11-22T14:00:00Z",
  valable: true,
  sequence: "Le souk",
  affirmations: [{ texte: "La chéchia est un couvre-chef.", source: "W1", citation: "en chéchia", debut_s: 12 }],
  sources: [{ id: "W1", type: "wikipedia", titre: "Chéchia", url: "https://fr.wikipedia.org/" }],
};

afterEach(() => {
  code = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function controlerUnFichier() {
  vi.stubGlobal("crypto", { subtle: { digest: async () => new Uint8Array([0, 171, 255]).buffer } });
  const fichier = new File(["%PDF"], "fiche.pdf", { type: "application/pdf" });
  Object.defineProperty(fichier, "arrayBuffer", { value: async () => new ArrayBuffer(4) });
  render(<PageVerifierClient />);
  await userEvent.upload(screen.getByLabelText("Fichier PDF à contrôler"), fichier);
}

describe("PageVerifierClient (P-15)", () => {
  it("par le code : montre le contenu émis, à comparer", async () => {
    code = DOCUMENT.code;
    const lire = vi.spyOn(api, "lire").mockResolvedValueOnce(DOCUMENT);
    render(<PageVerifierClient />);
    expect(await screen.findByText("Code émis par Eterna")).toBeInTheDocument();
    expect(screen.getByText("La chéchia est un couvre-chef.")).toBeInTheDocument();
    expect(screen.getByText(/Le code seul ne suffit pas/)).toBeInTheDocument();
    expect(lire).toHaveBeenCalledWith(`/verification/documents/${DOCUMENT.code}`);
  });

  it("fichier intact : seule son empreinte part", async () => {
    const lire = vi.spyOn(api, "lire").mockResolvedValueOnce(DOCUMENT);
    await controlerUnFichier();
    expect(await screen.findByText("Fichier authentique et intact")).toBeInTheDocument();
    expect(lire).toHaveBeenCalledWith("/verification/fichiers/00abff");
  });

  it("fichier modifié : non authentique", async () => {
    vi.spyOn(api, "lire").mockRejectedValueOnce(new ErreurApi("introuvable", 404));
    await controlerUnFichier();
    expect(await screen.findByText(/Ce fichier a été modifié/)).toBeInTheDocument();
  });

  it("le verdict prend le focus ; on peut en vérifier un autre", async () => {
    vi.spyOn(api, "lire").mockRejectedValueOnce(new ErreurApi("introuvable", 404));
    await controlerUnFichier();
    expect(await screen.findByRole("heading", { name: "Document non authentique" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Vérifier un autre document" }));
    expect(screen.getByRole("button", { name: "Choisir un fichier PDF" })).toBeInTheDocument();
  });

  it("autre chose qu'un PDF déposé : refusé, sans appel", () => {
    const lire = vi.spyOn(api, "lire");
    render(<PageVerifierClient />);
    const photo = new File(["x"], "photo.jpg", { type: "image/jpeg" });
    fireEvent.drop(screen.getByTestId("zone-fichier"), { dataTransfer: { files: [photo] } });
    expect(screen.getByRole("alert")).toHaveTextContent("n'est pas un PDF");
    expect(lire).not.toHaveBeenCalled();
  });

  it("fiche retirée : plus valable, sans le contenu", async () => {
    code = DOCUMENT.code;
    vi.spyOn(api, "lire").mockResolvedValueOnce({ code: DOCUMENT.code, emis_le: DOCUMENT.emis_le, valable: false });
    render(<PageVerifierClient />);
    expect(await screen.findByText("Document plus valable")).toBeInTheDocument();
    expect(screen.queryByText("La chéchia est un couvre-chef.")).not.toBeInTheDocument();
  });
});
