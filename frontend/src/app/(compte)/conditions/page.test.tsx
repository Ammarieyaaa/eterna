/**
 * Tests de la page Conditions d'utilisation (A3).
 *
 * On teste le composant PageConditionsClient directement ; la page
 * elle-même est un simple wrapper serveur qui délègue au client.
 */

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// Mocks Next.js
// ---------------------------------------------------------------------------

// next/navigation n'est pas disponible dans jsdom ; on le simule.
const remplacerMock = vi.fn();
let paramOnglet: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: remplacerMock }),
  useSearchParams: () => ({
    get: (cle: string) => (cle === "onglet" ? paramOnglet : null),
    toString: () => (paramOnglet ? `onglet=${paramOnglet}` : ""),
  }),
}));

import { PageConditionsClient } from "@/app/(compte)/conditions/PageConditionsClient";
import { ONGLETS_CONDITIONS, DERNIERE_MISE_A_JOUR } from "@/contenu/conditions";

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PageConditionsClient – Conditions d'utilisation (A3)", () => {
  beforeEach(() => {
    paramOnglet = null;
    remplacerMock.mockClear();
  });

  it("affiche le titre principal et la date de mise à jour", () => {
    render(<PageConditionsClient />);
    expect(
      screen.getByRole("heading", { level: 1, name: /Conditions d'utilisation/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(DERNIERE_MISE_A_JOUR)),
    ).toBeInTheDocument();
  });

  it("affiche les 3 onglets avec leur libellé", () => {
    render(<PageConditionsClient />);
    const tablist = screen.getByRole("tablist");
    const onglets = within(tablist).getAllByRole("tab");
    expect(onglets).toHaveLength(3);
    expect(onglets[0]).toHaveTextContent("Pour les créateurs");
    expect(onglets[1]).toHaveTextContent("Pour les archiveurs");
    expect(onglets[2]).toHaveTextContent("Confidentialité");
  });

  it("ouvre l'onglet « Pour les créateurs » par défaut (sans paramètre URL)", () => {
    render(<PageConditionsClient />);
    const ongletActif = screen.getByRole("tab", { name: /Pour les créateurs/i });
    expect(ongletActif).toHaveAttribute("aria-selected", "true");
  });

  it("affiche les 7 articles de l'onglet créateurs", () => {
    render(<PageConditionsClient />);
    const ongletCreateurs = ONGLETS_CONDITIONS.find(
      (o) => o.id === "createurs",
    )!;
    expect(ongletCreateurs.articles).toHaveLength(7);
    // Vérifie que le premier titre est visible dans le panneau actif
    expect(
      screen.getByText(ongletCreateurs.articles[0]!.titre),
    ).toBeInTheDocument();
  });

  it("passe sur l'onglet archiveurs au clic et affiche 6 articles", async () => {
    const utilisateur = userEvent.setup();
    render(<PageConditionsClient />);

    const tabArchiveurs = screen.getByRole("tab", {
      name: /Pour les archiveurs/i,
    });
    await utilisateur.click(tabArchiveurs);

    expect(tabArchiveurs).toHaveAttribute("aria-selected", "true");

    // Panneau des archiveurs
    const panneauArchiveurs = screen.getByRole("tabpanel", {
      name: /Pour les archiveurs/i,
    });
    const ongletArchiveurs = ONGLETS_CONDITIONS.find(
      (o) => o.id === "archiveurs",
    )!;
    expect(ongletArchiveurs.articles).toHaveLength(6);
    expect(panneauArchiveurs).toHaveTextContent(
      ongletArchiveurs.articles[0]!.titre,
    );
  });

  it("mentionne la commission de 30 % dans l'onglet archiveurs", async () => {
    const utilisateur = userEvent.setup();
    render(<PageConditionsClient />);

    await utilisateur.click(
      screen.getByRole("tab", { name: /Pour les archiveurs/i }),
    );

    expect(screen.getByText(/30\s*%/)).toBeInTheDocument();
    expect(screen.getByText(/70\s*%/)).toBeInTheDocument();
  });

  it("passe sur l'onglet Confidentialité au clic et affiche 4 articles", async () => {
    const utilisateur = userEvent.setup();
    render(<PageConditionsClient />);

    const tabConfi = screen.getByRole("tab", { name: /Confidentialité/i });
    await utilisateur.click(tabConfi);

    expect(tabConfi).toHaveAttribute("aria-selected", "true");

    const ongletConfi = ONGLETS_CONDITIONS.find(
      (o) => o.id === "confidentialite",
    )!;
    expect(ongletConfi.articles).toHaveLength(4);
    const panneau = screen.getByRole("tabpanel", { name: /Confidentialité/i });
    expect(panneau).toHaveTextContent(ongletConfi.articles[0]!.titre);
  });

  it("met à jour l'URL avec ?onglet= lors du changement d'onglet", async () => {
    const utilisateur = userEvent.setup();
    render(<PageConditionsClient />);

    await utilisateur.click(
      screen.getByRole("tab", { name: /Pour les archiveurs/i }),
    );

    expect(remplacerMock).toHaveBeenCalledWith(
      expect.stringContaining("onglet=archiveurs"),
      expect.objectContaining({ scroll: false }),
    );
  });

  it("ouvre l'onglet archiveurs quand le paramètre ?onglet=archiveurs est présent", () => {
    paramOnglet = "archiveurs";
    render(<PageConditionsClient />);

    const tabArchiveurs = screen.getByRole("tab", {
      name: /Pour les archiveurs/i,
    });
    expect(tabArchiveurs).toHaveAttribute("aria-selected", "true");
  });

  it("ouvre l'onglet confidentialité quand le paramètre ?onglet=confidentialite est présent", () => {
    paramOnglet = "confidentialite";
    render(<PageConditionsClient />);

    const tabConfi = screen.getByRole("tab", { name: /Confidentialité/i });
    expect(tabConfi).toHaveAttribute("aria-selected", "true");
  });

  it("ouvre le premier onglet si le paramètre ?onglet= est inconnu", () => {
    paramOnglet = "inconnu";
    render(<PageConditionsClient />);

    const premierOnglet = screen.getByRole("tab", {
      name: /Pour les créateurs/i,
    });
    expect(premierOnglet).toHaveAttribute("aria-selected", "true");
  });

  it("mentionne la licence éducation dans l'onglet créateurs", () => {
    render(<PageConditionsClient />);
    // Le panneau créateurs est actif par défaut ; plusieurs éléments mentionnent
    // « licence éducation » (titre et corps) : on vérifie qu'il y en a au moins un.
    const elements = screen.getAllByText(/licence éducation/i);
    expect(elements.length).toBeGreaterThan(0);
  });

  it("est utilisable au clavier (flèche droite passe à l'onglet suivant)", async () => {
    const utilisateur = userEvent.setup();
    render(<PageConditionsClient />);

    const premierOnglet = screen.getByRole("tab", {
      name: /Pour les créateurs/i,
    });
    premierOnglet.focus();
    await utilisateur.keyboard("{ArrowRight}");

    const deuxiemeOnglet = screen.getByRole("tab", {
      name: /Pour les archiveurs/i,
    });
    expect(deuxiemeOnglet).toHaveAttribute("aria-selected", "true");
  });
});
