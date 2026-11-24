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
import PageConfidentialite from "@/app/(compte)/confidentialite/page";
import { LienDocument } from "@/components/LienDocument";
import fr from "../../../../messages/fr.json";

// Les textes des documents viennent des traductions françaises (la version qui fait foi).
const ARTICLES_CONFIDENTIALITE = fr.documents_legaux.confidentialite;
const ONGLETS_CONDITIONS = Object.entries(fr.documents_legaux.onglets).map(([id, o]) => ({ id, ...o }));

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
      screen.getByText("Mise à jour le 17 novembre 2026"),
    ).toBeInTheDocument();
  });

  it("affiche 2 onglets (créateurs, archiveurs) : la confidentialité est un document séparé", () => {
    render(<PageConditionsClient />);
    const tablist = screen.getByRole("tablist");
    const onglets = within(tablist).getAllByRole("tab");
    expect(onglets).toHaveLength(2);
    expect(onglets[0]).toHaveTextContent("Pour les créateurs");
    expect(onglets[1]).toHaveTextContent("Pour les archiveurs");
    expect(screen.queryByRole("tab", { name: /Confidentialité/i })).not.toBeInTheDocument();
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

  it("page Confidentialité : ses 4 articles, sans onglets", async () => {
    render(await PageConfidentialite());
    expect(screen.getByRole("heading", { level: 1, name: "Confidentialité" })).toBeInTheDocument();
    expect(ARTICLES_CONFIDENTIALITE).toHaveLength(4);
    for (const article of ARTICLES_CONFIDENTIALITE) {
      expect(screen.getByRole("heading", { name: article.titre })).toBeInTheDocument();
    }
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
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

describe("LienDocument – lecture dans une fenêtre", () => {
  it("ouvre le document par-dessus la page, puis « J'ai lu » le referme", async () => {
    const utilisateur = userEvent.setup();
    render(
      <LienDocument document="confidentialite" className="underline">
        politique de confidentialité
      </LienDocument>,
    );
    const lien = screen.getByRole("link", { name: "politique de confidentialité" });
    // La vraie adresse reste sur le lien (nouvel onglet, lecteur d'écran).
    expect(lien).toHaveAttribute("href", "/confidentialite");
    await utilisateur.click(lien);
    const fenetre = screen.getByRole("dialog", { name: "Confidentialité" });
    expect(within(fenetre).getByText(ARTICLES_CONFIDENTIALITE[0]!.titre)).toBeInTheDocument();
    await utilisateur.click(within(fenetre).getByRole("button", { name: "J'ai lu" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("conditions : ouvre l'onglet demandé (archiveurs) et se ferme avec la croix", async () => {
    const utilisateur = userEvent.setup();
    render(
      <LienDocument document="conditions" onglet="archiveurs">
        conditions pour les archiveurs
      </LienDocument>,
    );
    expect(screen.getByRole("link")).toHaveAttribute("href", "/conditions?onglet=archiveurs");
    await utilisateur.click(screen.getByRole("link"));
    const fenetre = screen.getByRole("dialog", { name: "Conditions d'utilisation" });
    expect(within(fenetre).getByRole("tab", { name: /Pour les archiveurs/i })).toHaveAttribute("aria-selected", "true");
    await utilisateur.click(within(fenetre).getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
