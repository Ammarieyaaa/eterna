/** B1 · Accueil : barre de recherche, exemples, « Décrivez une scène », « Explorer les archives ». */

import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/",
}));

import { DecrivezUneScene } from "@/app/(site)/_accueil/DecrivezUneScene";
import { ExplorerArchives } from "@/app/(site)/_accueil/ExplorerArchives";
import {
  BarreRechercheAccueil,
  DELAI_EXEMPLE_MS,
} from "@/app/(site)/_accueil/BarreRechercheAccueil";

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
