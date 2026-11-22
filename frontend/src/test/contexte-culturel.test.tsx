/** P-15 · Onglet « Contexte culturel » de la fiche séquence (B3). */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ContexteCulturel, type FicheCulturelle } from "@/app/(site)/sequences/[id]/ContexteCulturel";
import { api, ErreurApi } from "@/lib/api";

const URL = "/sequences/s1/fiche-culturelle";

const PRETE: FicheCulturelle = {
  id: "f1",
  statut: "prete",
  affirmations: [
    {
      texte: "La chéchia est un couvre-chef traditionnel en laine feutrée rouge.",
      source: "W1",
      citation: "des enfants en chéchia",
      debut_s: 12,
    },
    {
      texte: "Un témoin raconte qu'on allait au souk de la médina le samedi.",
      source: "W2",
      citation: "on allait au souk de la médina",
      debut_s: 20,
    },
  ],
  sources: [
    { id: "W1", type: "wikipedia", titre: "Chéchia", url: "https://fr.wikipedia.org/wiki/Ch%C3%A9chia", licence: "CC BY-SA 4.0" },
    { id: "W2", type: "wikipedia", titre: "Souk", url: "https://fr.wikipedia.org/wiki/Souk", licence: "CC BY-SA 4.0" },
  ],
  remarque: null,
};

function createur(fiche: FicheCulturelle | null, autres: Partial<{ peut_demander: boolean; retiree: boolean }> = {}) {
  return { controle: false, peut_demander: true, retiree: false, fiche, ...autres };
}

afterEach(() => vi.restoreAllMocks());

describe("ContexteCulturel (P-15)", () => {
  it("sans compte : invite à se connecter, sans appeler l'API", () => {
    const lire = vi.spyOn(api, "lire");
    render(<ContexteCulturel sequenceId="s1" connecte={false} allerA={vi.fn()} />);
    expect(screen.getByText(/Connectez-vous avec un compte créateur/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/connexion?suite=%2Fsequences%2Fs1",
    );
    expect(lire).not.toHaveBeenCalled();
  });

  it("le créateur demande la fiche, puis voit la préparation en cours", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "lire")
      .mockResolvedValueOnce(createur(null))
      .mockResolvedValueOnce(createur({ ...PRETE, statut: "en_cours", affirmations: [], sources: [] }));
    const creer = vi.spyOn(api, "creer").mockResolvedValueOnce({});
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);

    expect(await screen.findByText(/Chaque repère est une phrase de Wikipédia recopiée/)).toBeInTheDocument();
    expect(screen.getByText(/non relue par l'archiveur/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Préparer la fiche culturelle" }));

    expect(creer).toHaveBeenCalledWith(URL);
    expect(await screen.findByText(/Quelques secondes/)).toBeInTheDocument();
  });

  it("fiche prête : phrases, passages cités, sources Wikipédia et minutage", async () => {
    const user = userEvent.setup();
    const allerA = vi.fn();
    vi.spyOn(api, "lire").mockResolvedValueOnce(createur(PRETE));
    render(<ContexteCulturel sequenceId="s1" connecte allerA={allerA} />);

    expect(await screen.findByText(/La chéchia est un couvre-chef/)).toBeInTheDocument();
    expect(screen.getByText("« des enfants en chéchia »")).toBeInTheDocument();
    const wikipedia = screen.getByRole("link", { name: /Wikipédia, « Chéchia »/ });
    expect(wikipedia).toHaveAttribute("href", PRETE.sources[0]!.url);
    expect(wikipedia).toHaveAttribute("target", "_blank");
    expect(wikipedia).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "Source 1" })).toHaveAttribute("href", "#source-f1-W1");

    await user.click(screen.getByRole("button", { name: /Cité à 0:12/ }));
    expect(allerA).toHaveBeenCalledWith(12);
  });

  it("fiche prête : téléchargement en PDF et lien de vérification", async () => {
    vi.spyOn(api, "lire").mockResolvedValueOnce(createur(PRETE));
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);
    const pdf = await screen.findByRole("link", { name: "Télécharger en PDF" });
    expect(pdf).toHaveAttribute("href", "/api/sequences/s1/fiche-culturelle.pdf");
    expect(pdf).toHaveAttribute("download");
    expect(screen.getByRole("link", { name: "Vérifier un document" })).toHaveAttribute("href", "/verifier");
  });

  it("pas assez de sources : le dit, sans erreur", async () => {
    vi.spyOn(api, "lire").mockResolvedValueOnce(
      createur({ ...PRETE, statut: "vide", affirmations: [], sources: [], remarque: "Pas assez de sources pour expliquer cette séquence." }),
    );
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);
    expect(await screen.findByText("Pas assez de sources pour expliquer cette séquence.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Réessayer" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chercher à nouveau" })).toBeInTheDocument();
  });

  it("échec du modèle : message et « Réessayer » relance la préparation", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "lire")
      .mockResolvedValueOnce(createur({ ...PRETE, statut: "echec", remarque: "Le modèle local ne répond pas." }))
      .mockResolvedValue(createur({ ...PRETE, statut: "en_cours" }));
    const creer = vi.spyOn(api, "creer").mockResolvedValueOnce({});
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);

    expect(await screen.findByText("Le modèle local ne répond pas.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(creer).toHaveBeenCalledWith(URL);
  });

  it("fiche retirée par l'archiveur : le dit, sans bouton", async () => {
    vi.spyOn(api, "lire").mockResolvedValueOnce(createur(null, { retiree: true, peut_demander: false }));
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);
    expect(await screen.findByText("L'archiveur a retiré la fiche culturelle de cette séquence.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Préparer la fiche culturelle" })).not.toBeInTheDocument();
  });

  it("l'archiveur voit les fiches de ses séquences et peut les retirer", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(api, "lire")
      .mockResolvedValueOnce({ controle: true, peut_demander: false, retiree: false, fiches: [{ ...PRETE, demandeur: "Nadia" }] })
      .mockResolvedValueOnce({ controle: true, peut_demander: false, retiree: true, fiches: [] });
    const creer = vi.spyOn(api, "creer").mockResolvedValueOnce({});
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);

    expect(await screen.findByText("Demandée par Nadia")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retirer la fiche culturelle" }));
    expect(creer).toHaveBeenCalledWith(`${URL}/retrait`);
    expect(await screen.findByText(/Vous avez retiré la fiche culturelle/)).toBeInTheDocument();
  });

  it("erreur de chargement : message en français et « Réessayer »", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "lire")
      .mockRejectedValueOnce(new ErreurApi("serveur", 500))
      .mockResolvedValueOnce(createur(null));
    render(<ContexteCulturel sequenceId="s1" connecte allerA={vi.fn()} />);
    await user.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByRole("button", { name: "Préparer la fiche culturelle" })).toBeInTheDocument();
  });
});
