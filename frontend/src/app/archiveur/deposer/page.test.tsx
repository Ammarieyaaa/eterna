/** C3 · Déposer une archive : conditions du bouton, options envoyées, erreurs. */

import { render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/deposer",
}));

import { codesLangues, formulaireDepot, OPTIONS_PAR_DEFAUT } from "@/lib/depot";
import { useFormats } from "@/lib/formats";
import { PageDeposerClient } from "./PageDeposerClient";

/** Faux XMLHttpRequest : garde le corps envoyé et répond ce qu'on lui demande. */
class FauxXHR {
  static dernier: FauxXHR | null = null;
  static reponse: { statut: number; corps: unknown } = { statut: 201, corps: { id: "arch-1" } };
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  withCredentials = false;
  responseType = "";
  status = 0;
  response: unknown = null;
  methode = "";
  url = "";
  corps: FormData | null = null;
  open(methode: string, url: string) {
    this.methode = methode;
    this.url = url;
  }
  send(corps: FormData) {
    this.corps = corps;
    FauxXHR.dernier = this;
    this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
    this.status = FauxXHR.reponse.statut;
    this.response = FauxXHR.reponse.corps;
    queueMicrotask(() => this.onload?.());
  }
}

const VIDEO = new File(["contenu"], "medina_tunis_1990.mp4", { type: "video/mp4" });

async function remplirMinimum() {
  const u = userEvent.setup();
  render(<PageDeposerClient />);
  await u.upload(document.querySelector<HTMLInputElement>('input[type="file"][accept="video/*,audio/*"]')!, VIDEO);
  await u.type(screen.getByLabelText("Titre"), "Médina de Tunis, 1990");
  await u.click(screen.getByLabelText("Je détiens les droits de cette archive"));
  await u.click(screen.getByLabelText(/J'accepte les/));
  return u;
}

beforeEach(() => {
  pousser.mockClear();
  FauxXHR.dernier = null;
  FauxXHR.reponse = { statut: 201, corps: { id: "arch-1" } };
  vi.stubGlobal("XMLHttpRequest", FauxXHR);
});
afterEach(() => vi.unstubAllGlobals());

describe("C3 · formulaire de dépôt", () => {
  it("affiche la commission en clair et la restauration décochée par défaut", () => {
    render(<PageDeposerClient />);
    expect(screen.getByText(/Eterna garde 20 % de chaque licence vendue/)).toHaveTextContent(
      "Vous recevez les 80 % restants.",
    );
    expect(screen.getByLabelText("Préparer une version restaurée (son et image)")).not.toBeChecked();
    expect(screen.getByLabelText("Découper la vidéo en séquences")).toBeChecked();
  });

  it("bouton désactivé tant qu'une condition manque (fichier, droits, conditions)", async () => {
    const u = userEvent.setup();
    render(<PageDeposerClient />);
    const bouton = screen.getByRole("button", { name: "Déposer et lancer la préparation" });
    expect(bouton).toBeDisabled();

    await u.upload(document.querySelector<HTMLInputElement>('input[accept="video/*,audio/*"]')!, VIDEO);
    await u.type(screen.getByLabelText("Titre"), "Médina");
    expect(bouton).toBeDisabled(); // ni droits ni conditions

    await u.click(screen.getByLabelText("Je détiens les droits de cette archive"));
    expect(bouton).toBeDisabled(); // conditions non acceptées

    await u.click(screen.getByLabelText(/J'accepte les/));
    expect(bouton).toBeEnabled();
  });

  it("affiche le fichier choisi et rappelle que l'original est gardé tel quel", async () => {
    await remplirMinimum();
    expect(screen.getByText("medina_tunis_1990.mp4")).toBeInTheDocument();
    expect(screen.getByText("Votre original est gardé tel quel.")).toBeInTheDocument();
  });

  it("refuse un fichier qui n'est ni vidéo ni audio, près du fichier", async () => {
    const u = userEvent.setup({ applyAccept: false });
    render(<PageDeposerClient />);
    await u.upload(
      document.querySelector<HTMLInputElement>('input[accept="video/*,audio/*"]')!,
      new File(["x"], "notes.txt", { type: "text/plain" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Ce fichier n'est ni une vidéo ni un audio.");
  });

  it("les options cochées sont envoyées, puis on passe à la préparation (C4)", async () => {
    const u = await remplirMinimum();
    await u.click(screen.getByLabelText("Proposer un prix pour chaque séquence")); // décochée
    await u.click(screen.getByLabelText("Préparer une version restaurée (son et image)")); // cochée
    await u.click(screen.getByRole("button", { name: "Déposer et lancer la préparation" }));

    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/arch-1/preparation"));
    const xhr = FauxXHR.dernier!;
    expect(xhr.methode).toBe("POST");
    expect(xhr.url).toBe("/api/archives");
    expect(xhr.withCredentials).toBe(true);
    const corps = xhr.corps!;
    expect(corps.get("titre")).toBe("Médina de Tunis, 1990");
    expect(corps.get("droits_detenus")).toBe("true");
    expect(corps.get("accord_personnes")).toBe("false");
    expect(corps.get("education_gratuite")).toBe("true"); // cochée par défaut
    expect(corps.get("conditions_acceptees")).toBe("true");
    expect(JSON.parse(String(corps.get("options")))).toEqual({
      sequences: true,
      sous_titres: true,
      langues_sous_titres: ["fr"],
      titres: true,
      prix: false,
      restauration: true,
    });
  });

  it("l'archiveur peut refuser la licence éducation gratuite", async () => {
    const u = await remplirMinimum();
    const caseEducation = screen.getByLabelText("Autoriser la licence éducation gratuite");
    expect(caseEducation).toBeChecked();
    await u.click(caseEducation);
    await u.click(screen.getByRole("button", { name: "Déposer et lancer la préparation" }));

    await waitFor(() => expect(pousser).toHaveBeenCalled());
    expect(FauxXHR.dernier!.corps!.get("education_gratuite")).toBe("false");
  });

  it("erreur 422 de l'API : message affiché près du fichier", async () => {
    FauxXHR.reponse = { statut: 422, corps: { detail: "Ce fichier est illisible." } };
    const u = await remplirMinimum();
    await u.click(screen.getByRole("button", { name: "Déposer et lancer la préparation" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ce fichier est illisible.");
    expect(pousser).not.toHaveBeenCalled();
  });

  it("erreur serveur : message en français et « Réessayer »", async () => {
    FauxXHR.reponse = { statut: 503, corps: { detail: "La préparation n'a pas pu démarrer." } };
    const u = await remplirMinimum();
    await u.click(screen.getByRole("button", { name: "Déposer et lancer la préparation" }));
    const alerte = await screen.findByRole("alert");
    expect(alerte).toHaveTextContent("La préparation n'a pas pu démarrer.");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});

describe("C3 · outils", () => {
  it("noms de langues → codes de l'API", () => {
    expect(codesLangues("Derja, arabe")).toEqual(["derja", "ar"]);
    expect(codesLangues("Français, anglais")).toEqual(["fr", "en"]);
    expect(codesLangues("swahili")).toEqual(["swahili"]);
  });

  it("durée lisible", () => {
    const dureeLisible = renderHook(() => useFormats()).result.current.dureeLongue;
    expect(dureeLisible(4320)).toBe("1 h 12 min");
    expect(dureeLisible(95)).toBe("1 min 35");
    expect(dureeLisible(40)).toBe("40 s");
  });

  it("le formulaire omet les champs vides", () => {
    const corps = formulaireDepot({
      fichier: VIDEO,
      titre: " Titre ",
      annee: "",
      lieu: "",
      langues: "",
      description: "",
      options: OPTIONS_PAR_DEFAUT,
      droitsDetenus: true,
      accordPersonnes: true,
      educationGratuite: true,
      formulaires: [],
      conditionsAcceptees: true,
    });
    expect(corps.get("titre")).toBe("Titre");
    expect(corps.has("annee")).toBe(false);
    expect(corps.has("langues")).toBe(false);
  });
});
