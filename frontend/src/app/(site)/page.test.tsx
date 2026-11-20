/** B1 · Accueil : barre de recherche, exemples, « Ajoutées cette semaine ». */

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/",
}));

import { AjouteesCetteSemaine } from "@/app/(site)/_accueil/AjouteesCetteSemaine";
import { DecrivezUneScene } from "@/app/(site)/_accueil/DecrivezUneScene";
import { ExplorerArchives } from "@/app/(site)/_accueil/ExplorerArchives";
import {
  BarreRechercheAccueil,
  DELAI_EXEMPLE_MS,
} from "@/app/(site)/_accueil/BarreRechercheAccueil";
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
const AVEC_IMAGE: ResultatRecherche = {
  ...SEQUENCE,
  vignette: "https://stockage.exemple.org/vignette.jpg",
};

function repondre(corps: unknown, statut = 200) {
  return vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify(corps), {
        status: statut,
        headers: { "Content-Type": "application/json" },
      }),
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
    const champ = screen.getByRole("searchbox", {
      name: "Rechercher dans les archives",
    });
    expect(champ).toHaveAttribute("name", "q");
    expect(champ.closest("form")).toHaveAttribute("action", "/recherche");
    expect(champ.closest("form")).toHaveAttribute("method", "get");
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
    expect(screen.getByRole("searchbox")).toHaveAttribute(
      "placeholder",
      "un marché à Dakar en 1974",
    );
  });
});

describe("Ajoutées cette semaine", () => {
  it("affiche les séquences renvoyées par l'API", async () => {
    const fetch = repondre([AVEC_IMAGE]);
    vi.stubGlobal("fetch", fetch);
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(
      await screen.findByRole("link", { name: "Témoignage d'un archiviste" }),
    ).toHaveAttribute("href", "/sequences/s1");
    expect(String(fetch.mock.calls[0][0])).toContain(
      "/api/recherche/recentes?limite=12",
    );
    expect(screen.getByText("dès 40 DT")).toBeInTheDocument();
  });

  it("ne montre que les séquences qui ont une image, trois au plus", async () => {
    const autres = [2, 3, 4].map((n) => ({
      ...AVEC_IMAGE,
      id: `s${n}`,
      titre: `Séquence ${n}`,
    }));
    vi.stubGlobal("fetch", repondre([SEQUENCE, AVEC_IMAGE, ...autres]));
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(
      await screen.findByRole("link", { name: "Témoignage d'un archiviste" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Séquence 3" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Séquence 4" }),
    ).not.toBeInTheDocument();
  });

  it("séquences publiées mais toutes sans image : le dit, sans prétendre qu'il n'y en a aucune", async () => {
    vi.stubGlobal("fetch", repondre([SEQUENCE]));
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(
      await screen.findByText(/n'ont pas encore d'image/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Aucune séquence publiée/),
    ).not.toBeInTheDocument();
  });

  it("état vide : une phrase utile", async () => {
    vi.stubGlobal("fetch", repondre([]));
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(
      await screen.findByText(/Aucune séquence publiée pour l'instant/),
    ).toBeInTheDocument();
  });

  it("état erreur : message en français et « Réessayer » relance le chargement", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify([AVEC_IMAGE]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetch);
    render(<AjouteesCetteSemaine connecte={false} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Une erreur est survenue de notre côté",
    );
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: "Témoignage d'un archiviste" }),
      ).toBeInTheDocument(),
    );
  });
});

describe("Explorer les archives", () => {
  it("une rangée par entrée, et chaque carte lance la bonne recherche", () => {
    render(<ExplorerArchives />);
    expect(
      screen.getByRole("group", { name: "Par région" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Maghreb/ })).toHaveAttribute(
      "href",
      "/recherche?q=Maghreb&region=Maghreb",
    );
    expect(
      screen.getByRole("link", { name: "Archives en derja" }),
    ).toHaveAttribute("href", "/recherche?q=archives+en+derja&langue=derja");
    expect(screen.getByRole("link", { name: /Musique/ })).toHaveAttribute(
      "href",
      "/recherche?q=Musique",
    );
  });

  it("rangées sans fin : flèches toujours actives, copies des cartes cachées et hors clavier", () => {
    const { container } = render(<ExplorerArchives />);
    expect(
      screen.getByRole("button", { name: "Par région : précédents" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Par région : suivants" }),
    ).toBeEnabled();
    // Chaque carte est posée cinq fois, mais une seule est lue et atteinte au clavier.
    expect(screen.getAllByRole("link", { name: /Maghreb/ })).toHaveLength(1);
    const toutes = container.querySelectorAll(
      'a[href="/recherche?q=Maghreb&region=Maghreb"]',
    );
    expect(toutes).toHaveLength(5);
    const copies = [...toutes].filter((a) => a.closest("[inert]"));
    expect(copies).toHaveLength(4);
    copies.forEach((a) =>
      expect(a.closest('[aria-hidden="true"]')).not.toBeNull(),
    );
  });
});

describe("Décrivez une scène", () => {
  it("chaque image lance la recherche avec sa phrase", () => {
    render(<DecrivezUneScene />);
    expect(
      screen.getByRole("heading", {
        name: "Décrivez une scène. La recherche la retrouve.",
      }),
    ).toBeInTheDocument();
    const liens = screen.getAllByRole("link", { name: /^Chercher « / });
    expect(liens).toHaveLength(6);
    expect(
      screen.getByRole("link", {
        name: "Chercher « la place Bab Souika à Tunis »",
      }),
    ).toHaveAttribute("href", "/recherche?q=la+place+Bab+Souika+%C3%A0+Tunis");
  });
});
