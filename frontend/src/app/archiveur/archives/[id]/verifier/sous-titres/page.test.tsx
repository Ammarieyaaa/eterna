/** C7 · Corriger les sous-titres : original de droite à gauche, mots incertains, case, enregistrement, langues. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/verifier/sous-titres",
}));

import { languesDe, PageSousTitresClient, type LigneSousTitre } from "./PageSousTitresClient";

const ETAPES = [
  { etape: "sequences", libelle: "Séquences", requise: true, validee: true, detail: null },
  { etape: "sous_titres", libelle: "Sous-titres", requise: true, validee: false, detail: "2 lignes à relire." },
  { etape: "droits", libelle: "Droits et accords", requise: true, validee: false, detail: null },
];

const LIGNE = (id: string, langue: string, texte: string, extra: Partial<LigneSousTitre> = {}): LigneSousTitre => ({
  id,
  langue,
  debut_s: 2,
  fin_s: 6,
  texte,
  a_verifier: false,
  relu: false,
  original: "السوق كان يحل مع الفجر",
  langue_originale: "derja",
  mots_incertains: [],
  ...extra,
});

function fausseApi(lignes: Record<string, LigneSousTitre[]>) {
  const envois: Array<{ url: string; corps: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      if (init?.method === "PATCH") {
        envois.push({ url: u, corps: JSON.parse(String(init.body)) });
        return Promise.resolve(Response.json([]));
      }
      const m = /\/sequences\/(s\d)\/sous-titres$/.exec(u);
      if (m) return Promise.resolve(Response.json(lignes[m[1]!] ?? []));
      if (u.endsWith("/verification"))
        return Promise.resolve(Response.json({ archive_id: "a1", statut_archive: "a_verifier", etapes: ETAPES, signature_possible: false }));
      if (u.endsWith("/sequences"))
        return Promise.resolve(
          Response.json(
            Object.keys(lignes).map((id, i) => ({
              id,
              numero: i + 1,
              debut_s: 0,
              fin_s: 42,
              titre: null,
              prix_documentaire_millimes: null,
              statut: "brouillon",
              validations: [],
              accords: [],
            })),
          ),
        );
      return Promise.resolve(Response.json({ id: "a1", titre: "Médina de Tunis, 1990", options_ia: {} }));
    }),
  );
  return envois;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("C7 · corriger les sous-titres", () => {
  it("affiche l'original de droite à gauche, le sous-titre modifiable et le mot incertain en orange", async () => {
    fausseApi({
      s1: [LIGNE("l1", "fr", "Le souk ouvrait à l'aube."), LIGNE("l2", "fr", "Chaque métier avait sa rue.", { mots_incertains: ["نهجها"] })],
    });
    render(<PageSousTitresClient archiveId="a1" />);
    expect(await screen.findByDisplayValue("Le souk ouvrait à l'aube.")).toBeInTheDocument();
    expect(screen.getAllByText("السوق كان يحل مع الفجر")[0]).toHaveAttribute("dir", "rtl");
    expect(screen.getByText("Mot incertain : « نهجها ». Écoutez et corrigez si besoin.")).toBeInTheDocument();
    expect(screen.getByText(/Séquence 1 sur 1\. Les lignes et les mots/)).toBeInTheDocument();
  });

  it("« Valider et continuer » désactivé tant que la case n'est pas cochée ; puis lignes corrigées et étape validée", async () => {
    const envois = fausseApi({ s1: [LIGNE("l1", "fr", "Le souk ouvrait à l'aube.")] });
    const u = userEvent.setup();
    render(<PageSousTitresClient archiveId="a1" />);
    const champ = await screen.findByDisplayValue("Le souk ouvrait à l'aube.");
    const bouton = screen.getByRole("button", { name: "Valider et continuer" });
    expect(bouton).toBeDisabled();
    await u.clear(champ);
    await u.type(champ, "Le souk s'ouvrait à l'aube.");
    await u.click(screen.getByLabelText("J'ai relu les sous-titres de cette séquence"));
    await u.click(bouton);
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/verifier/droits"));
    expect(envois[0]).toEqual({
      url: "/api/sequences/s1/sous-titres",
      corps: { lignes: [{ id: "l1", texte: "Le souk s'ouvrait à l'aube." }] },
    });
    expect(envois[1]).toEqual({ url: "/api/sequences/s1", corps: { valide: { sous_titres: true } } });
  });

  it("plusieurs langues : le français d'abord, l'anglais ensuite, puis l'étape est validée pour la séquence", async () => {
    const envois = fausseApi({ s1: [LIGNE("en1", "en", "The souk opened at dawn."), LIGNE("fr1", "fr", "Le souk ouvrait à l'aube.")] });
    const u = userEvent.setup();
    render(<PageSousTitresClient archiveId="a1" />);
    expect(await screen.findByDisplayValue("Le souk ouvrait à l'aube.")).toBeInTheDocument();
    expect(screen.getByText("Les sous-titres en anglais seront relus après.")).toBeInTheDocument();
    await u.click(screen.getByLabelText("J'ai relu les sous-titres de cette séquence"));
    await u.click(screen.getByRole("button", { name: "Valider et continuer" }));
    expect(await screen.findByDisplayValue("The souk opened at dawn.")).toBeInTheDocument();
    expect(envois.map((e) => e.url)).toEqual(["/api/sequences/s1/sous-titres"]);
    expect(screen.getByLabelText("J'ai relu les sous-titres de cette séquence")).not.toBeChecked();
    await u.click(screen.getByLabelText("J'ai relu les sous-titres de cette séquence"));
    await u.click(screen.getByRole("button", { name: "Valider et continuer" }));
    await waitFor(() => expect(pousser).toHaveBeenCalled());
    expect(envois.at(-1)).toEqual({ url: "/api/sequences/s1", corps: { valide: { sous_titres: true } } });
  });

  it("aucun sous-titre produit : le dit et propose de continuer", async () => {
    fausseApi({ s1: [] });
    const u = userEvent.setup();
    render(<PageSousTitresClient archiveId="a1" />);
    expect(await screen.findByText(/aucun sous-titre n'a été préparé pour l'instant/)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Continuer" }));
    expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/verifier/droits");
  });

  it("ordre des langues : français en premier", () => {
    expect(languesDe([LIGNE("a", "en", ""), LIGNE("b", "fr", ""), LIGNE("c", "ar", "")])).toEqual(["fr", "ar", "en"]);
  });
});
