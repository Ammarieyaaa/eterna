/** B1 · Accueil : barre de recherche, exemples, « Ajoutées cette semaine ». */

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/",
}));

import { AjouteesCetteSemaine } from "@/app/(site)/_accueil/AjouteesCetteSemaine";
import { BarreRechercheAccueil, DELAI_EXEMPLE_MS } from "@/app/(site)/_accueil/BarreRechercheAccueil";
import type { ResultatRecherche } from "@/lib/recherche";

const SEQUENCE: ResultatRecherche = {
  id: "s1",
  titre: "Témoignage d'un archiviste",
  lieu: "Tunis",
  annee: 2026,
  langue: "derja",
  duree_s: 45,
  phrase: null,
  mots_communs: [],
  prix_des: 40000,
  gratuit_education: true,
  accord_personnes: true,
  personnes_filmees: 1,
  vignette: null,
};

function repondre(corps: unknown, statut = 200) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } }),
  );
}

function mouvementReduit(reduit: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((requete: string) => ({
      matches: reduit && requete.includes("reduce"),
      media: requete,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("barre de recherche de l'accueil", () => {
  it("la recherche envoie vers /recherche?q=", () => {
    mouvementReduit(true);
    render(<BarreRechercheAccueil />);
    const champ = screen.getByRole("searchbox", { name: "Rechercher dans les archives" });
    expect(champ).toHaveAttribute("name", "q");
    expect(champ.closest("form")).toHaveAttribute("action", "/recherche");
    expect(champ.closest("form")).toHaveAttribute("method", "get");
  });

  it("chaque exemple mène à sa recherche", () => {
    mouvementReduit(true);
    render(<BarreRechercheAccueil />);
    expect(screen.getByRole("link", { name: "un carnaval en Haïti" })).toHaveAttribute(
      "href",
      "/recherche?q=un+carnaval+en+Ha%C3%AFti",
    );
    expect(screen.getAllByRole("link")).toHaveLength(4);
  });

  it("la phrase d'exemple change toutes les 3 s", () => {
    vi.useFakeTimers();
    mouvementReduit(false);
    render(<BarreRechercheAccueil />);
    const champ = screen.getByRole("searchbox");
    expect(champ).toHaveAttribute("placeholder", "un marché à Dakar en 1974");
    act(() => vi.advanceTimersByTime(DELAI_EXEMPLE_MS));
    expect(champ).toHaveAttribute("placeholder", "la neige à Montréal");
  });

  it("la phrase d'exemple ne change pas avec prefers-reduced-motion", () => {
    vi.useFakeTimers();
    mouvementReduit(true);
    render(<BarreRechercheAccueil />);
    act(() => vi.advanceTimersByTime(DELAI_EXEMPLE_MS * 3));
    expect(screen.getByRole("searchbox")).toHaveAttribute("placeholder", "un marché à Dakar en 1974");
  });
});

describe("Ajoutées cette semaine", () => {
  it("affiche les séquences renvoyées par l'API", async () => {
    const fetch = repondre([SEQUENCE]);
    vi.stubGlobal("fetch", fetch);
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(await screen.findByRole("link", { name: "Témoignage d'un archiviste" })).toHaveAttribute(
      "href",
      "/sequences/s1",
    );
    expect(String(fetch.mock.calls[0][0])).toContain("/api/recherche/recentes?limite=3");
    expect(screen.getByText("dès 40 DT")).toBeInTheDocument();
  });

  it("état vide : une phrase utile", async () => {
    vi.stubGlobal("fetch", repondre([]));
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(await screen.findByText(/Aucune séquence publiée pour l'instant/)).toBeInTheDocument();
  });

  it("état erreur : message en français et « Réessayer » relance le chargement", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([SEQUENCE]), { status: 200, headers: { "Content-Type": "application/json" } }),
      );
    vi.stubGlobal("fetch", fetch);
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Une erreur est survenue de notre côté");
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.getByRole("link", { name: "Témoignage d'un archiviste" })).toBeInTheDocument());
  });
});
