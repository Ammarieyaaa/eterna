/** Page « Crédits et licences » : l'attribution est affichée, pas seulement dans le dépôt. */

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Credits from "@/app/(site)/credits/page";
import genere from "@/lib/credits.genere.json";

describe("Crédits et licences", () => {
  it("crédite modèles, jeux de données et chaque article de Wikipédia à sa révision", async () => {
    render(await Credits());
    expect(screen.getByRole("heading", { level: 1, name: "Crédits et licences" })).toBeInTheDocument();
    for (const nom of ["LinTO ASR tunisien 0.1", "TunSwitch", "FLORES-200", "FFmpeg", "next-intl", "IBM Plex Sans Arabic"]) {
      expect(screen.getByRole("link", { name: nom })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute("rel", expect.stringContaining("license"));
    for (const article of genere.articles) {
      expect(screen.getByRole("link", { name: article.titre })).toHaveAttribute("href", article.url);
    }
  });

  it("replie les longues listes sans les retirer de la page", async () => {
    const { container } = render(await Credits());
    const replis = container.querySelectorAll("details");
    expect(replis).toHaveLength(2);
    for (const repli of replis) expect(repli).not.toHaveAttribute("open");
    expect(screen.getByText(`Voir les ${genere.articles.length} articles`)).toBeInTheDocument();
    expect(screen.getByText(`Voir les ${genere.photos.length} photographies`)).toBeInTheDocument();
    // L'attribution reste due : chaque lien est dans le document, même replié.
    expect(replis[0].querySelectorAll("a")).toHaveLength(genere.articles.length);
  });

  it("mène droit à chaque rubrique et ne donne aucun numéro de version", async () => {
    const { container } = render(await Credits());
    const rubriques = within(screen.getByRole("navigation", { name: "Rubriques de la page" })).getAllByRole("link");
    for (const lien of rubriques) {
      const cible = lien.getAttribute("href")!.slice(1);
      expect(container.querySelector(`section#${cible}`)).not.toBeNull();
    }
    expect(screen.getByRole("link", { name: "Redis" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Redis \d/);
  });
});
