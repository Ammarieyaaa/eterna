/** C5 · Vérifier les séquences : tableau, fusion, recoupe, suppression, validation puis étape suivante. */

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/verifier/sequences",
}));

import { etapePrecedente, etapeSuivante, type EtapeVerification } from "@/lib/verification";
import { lireTemps, PageSequencesClient } from "./PageSequencesClient";

const ETAPES: EtapeVerification[] = [
  { etape: "sequences", libelle: "Séquences", requise: true, validee: false, detail: null },
  { etape: "titres", libelle: "Titres et descriptions", requise: true, validee: false, detail: null },
  { etape: "transcription", libelle: "Transcription", requise: true, validee: false, detail: null },
  { etape: "sous_titres", libelle: "Sous-titres", requise: false, validee: false, detail: null },
  { etape: "droits", libelle: "Droits et accords", requise: true, validee: false, detail: null },
  { etape: "prix", libelle: "Prix", requise: true, validee: false, detail: null },
];

const SEQ = (n: number, debut: number, fin: number, raison: string) => ({
  id: `s${n}`,
  numero: n,
  debut_s: debut,
  fin_s: fin,
  raison_coupure: raison,
  titre: null,
  prix_documentaire_millimes: null,
  statut: "brouillon",
  validations: [],
  accords: [],
});

function fausseApi(sequences = [SEQ(1, 0, 42, "Début du film"), SEQ(2, 42, 80, "Changement de plan")]) {
  const envois: Array<{ methode: string; url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      const methode = init?.method ?? "GET";
      if (methode !== "GET") {
        envois.push({ methode, url: u, corps: init?.body ? JSON.parse(String(init.body)) : null });
        return Promise.resolve(methode === "DELETE" ? new Response(null, { status: 204 }) : Response.json({}));
      }
      if (u.endsWith("/verification"))
        return Promise.resolve(Response.json({ archive_id: "a1", statut_archive: "a_verifier", etapes: ETAPES, signature_possible: false }));
      if (u.endsWith("/sequences")) return Promise.resolve(Response.json(sequences));
      return Promise.resolve(Response.json({ id: "a1", titre: "Médina de Tunis, 1990", options_ia: {} }));
    }),
  );
  return envois;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("C5 · vérifier les séquences", () => {
  it("tableau : début et fin, durée, raison de la coupure", async () => {
    fausseApi();
    render(<PageSequencesClient archiveId="a1" />);
    expect(await screen.findByText("La vidéo a été découpée automatiquement en 2 séquences. Gardez, fusionnez, recoupez ou supprimez.")).toBeInTheDocument();
    expect(screen.getByText(/Découpage automatique d'après les pauses, les changements de plan/)).toBeInTheDocument();
    const lignes = screen.getAllByRole("row").slice(1);
    expect(within(lignes[0]!).getByText("00:00 à 00:42")).toBeInTheDocument();
    expect(within(lignes[0]!).getByText("42 s")).toBeInTheDocument();
    expect(within(lignes[1]!).getByText("Changement de plan")).toBeInTheDocument();
    expect(screen.getByText("Vérification de « Médina de Tunis, 1990 »")).toBeInTheDocument();
  });

  it("fusionner avec la suivante envoie les deux séquences voisines ; la dernière ne peut pas fusionner", async () => {
    const envois = fausseApi();
    render(<PageSequencesClient archiveId="a1" />);
    const boutons = await screen.findAllByRole("button", { name: /Fusionner/ });
    expect(boutons[1]).toBeDisabled();
    await userEvent.click(boutons[0]!);
    await waitFor(() =>
      expect(envois).toContainEqual({ methode: "POST", url: "/api/archives/a1/sequences/fusion", corps: { ids: ["s1", "s2"] } }),
    );
  });

  it("recouper : point de coupe à l'intérieur de la séquence seulement", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageSequencesClient archiveId="a1" />);
    await u.click((await screen.findAllByRole("button", { name: /Recouper/ }))[0]!);
    const champ = screen.getByLabelText("Couper à");
    expect(champ).toHaveValue("00:21");
    await u.clear(champ);
    await u.type(champ, "01:30");
    expect(screen.getByRole("button", { name: "Couper" })).toBeDisabled();
    await u.clear(champ);
    await u.type(champ, "00:30");
    await u.click(screen.getByRole("button", { name: "Couper" }));
    await waitFor(() => expect(envois).toContainEqual({ methode: "POST", url: "/api/sequences/s1/recoupe", corps: { a_s: 30 } }));
  });

  it("supprimer après confirmation", async () => {
    const envois = fausseApi();
    vi.stubGlobal("confirm", () => true);
    render(<PageSequencesClient archiveId="a1" />);
    await userEvent.click((await screen.findAllByRole("button", { name: /Supprimer/ }))[1]!);
    await waitFor(() => expect(envois.some((e) => e.methode === "DELETE" && e.url === "/api/sequences/s2")).toBe(true));
  });

  it("« Valider les séquences » valide l'étape puis passe à l'étape suivante demandée au dépôt", async () => {
    const envois = fausseApi();
    render(<PageSequencesClient archiveId="a1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Valider les séquences" }));
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/verifier/titres"));
    expect(envois[0]).toEqual({ methode: "POST", url: "/api/archives/a1/verification", corps: { etapes: ["sequences"] } });
  });

  it("aucune séquence : le dit, et rien à valider", async () => {
    fausseApi([]);
    render(<PageSequencesClient archiveId="a1" />);
    expect(await screen.findByText(/L'IA n'a proposé aucune séquence/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Valider les séquences" })).toBeDisabled();
  });

  it("fil d'étapes : suivante et précédente selon ce qui a été demandé (sous-titres non requis sautés)", () => {
    expect(etapeSuivante(ETAPES, "sequences")).toBe("titres");
    expect(etapeSuivante(ETAPES, "titres")).toBe("droits");
    expect(etapeSuivante(ETAPES, "prix")).toBe("signature");
    expect(etapePrecedente(ETAPES, "sequences")).toBeNull();
    expect(etapePrecedente(ETAPES, "signature")).toBe("prix");
  });

  it("lecture des temps", () => {
    expect(lireTemps("01:20")).toBe(80);
    expect(lireTemps("45")).toBe(45);
    expect(lireTemps("abc")).toBeNull();
  });
});
