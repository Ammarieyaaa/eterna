/**
 * Tests B5 : page de paiement.
 *
 * Critères vérifiés :
 * - Le bandeau « Paiement simulé pour la démo » est affiché.
 * - Les 4 moyens de paiement sont présentés.
 * - Aucune donnée de carte n'est envoyée à l'API (seul { moyen } est transmis).
 * - Les états chargement, erreur et vide sont rendus.
 * - La redirection vers B6 suit le paiement simulé réussi.
 */

import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { PagePaiementClient } from "./PagePaiementClient";

// ---------------------------------------------------------------------------
// Mocks globaux : toujours au niveau module pour vitest
// ---------------------------------------------------------------------------

const mockPush = vi.fn();
const mockRouter = { push: mockPush, replace: vi.fn(), back: vi.fn() };

vi.mock("next/navigation", () => ({
  useRouter: () => mockRouter,
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// vi.mock est hoisted avant les déclarations : on déclare les spies
// DANS la factory (pas de référence à des variables de portée module).
const { mockLire, mockCreer } = vi.hoisted(() => ({
  mockLire: vi.fn(),
  mockCreer: vi.fn(),
}));

vi.mock("@/lib/api", () => {
  // Classe déclarée à l'intérieur de la factory pour éviter la TDZ.
  class ErreurApiMock extends Error {
    code: string;
    statut: number;
    details: unknown;
    constructor(code = "serveur", statut = 500, message?: string) {
      super(message ?? "Erreur");
      this.name = "ErreurApi";
      this.code = code;
      this.statut = statut;
      this.details = null;
    }
  }
  return {
    api: { lire: mockLire, creer: mockCreer },
    ErreurApi: ErreurApiMock,
  };
});

// ---------------------------------------------------------------------------
// Données de test
// ---------------------------------------------------------------------------

const licenceDeTest = {
  id: "licence-uuid-b5",
  numero: "LIC-2026-0001",
  sequence_id: "seq-uuid-001",
  sequence_titre: "Premier hiver à Montréal",
  usage: "documentaire" as const,
  statut: "en_attente_paiement",
  prix_millimes: 90_000,
  part_archiveur_millimes: 63_000,
  part_eterna_millimes: 27_000,
  territoire: "monde entier",
  debut: "2026-11-18T00:00:00Z",
  fin: "2028-11-18T00:00:00Z",
  cree_le: "2026-11-18T14:00:00Z",
};

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function rendrePage(connecte = true) {
  return render(<PagePaiementClient licenceId="licence-uuid-b5" connecte={connecte} />);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("PagePaiementClient (B5)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLire.mockResolvedValue(licenceDeTest);
    mockCreer.mockResolvedValue({});
  });

  it("affiche le squelette pendant le chargement", async () => {
    let resoudre!: (valeur: unknown) => void;
    const promesse = new Promise((resolve) => {
      resoudre = resolve;
    });
    mockLire.mockReturnValue(promesse);

    const { unmount } = rendrePage();
    expect(screen.getByRole("status", { name: /chargement/i })).toBeTruthy();

    // Résolution propre de la promesse et démontage pour éviter tout blocage
    resoudre(licenceDeTest);
    unmount();
  });

  it("affiche les 4 moyens de paiement et le bandeau simulé", async () => {
    rendrePage();

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /paiement/i })).toBeTruthy();
    });

    // Bandeau simulé obligatoire (critère d'acceptation)
    expect(screen.getByText(/Paiement simulé pour la démo/i)).toBeTruthy();

    // Les 4 moyens de la maquette B5
    expect(screen.getByText("Carte bancaire")).toBeTruthy();
    expect(screen.getByText("e-DINAR")).toBeTruthy();
    expect(screen.getByText("Flouci")).toBeTruthy();
    expect(screen.getByText("PayPal")).toBeTruthy();
  });

  it("envoie uniquement { moyen } à l'API, jamais les données de carte", async () => {
    rendrePage();

    await waitFor(() => screen.getByRole("button", { name: /payer/i }));
    fireEvent.click(screen.getByRole("radio", { name: /^Carte bancaire/ }));
    fireEvent.click(screen.getByRole("button", { name: /payer/i }));

    await waitFor(() => {
      // Critère : le corps envoyé ne contient que le moyen choisi.
      expect(mockCreer).toHaveBeenCalledWith(
        "/licences/licence-uuid-b5/paiement",
        { moyen: "carte" },
      );
      // Aucune donnée bancaire dans l'appel.
      const corps = mockCreer.mock.calls[0][1] as Record<string, unknown>;
      expect(corps).not.toHaveProperty("numero");
      expect(corps).not.toHaveProperty("cvv");
      expect(corps).not.toHaveProperty("expiration");
      expect(corps).not.toHaveProperty("nomCarte");
    });
  });

  it("carte fictive pré-remplie et non modifiable ; aucune fausse promesse de sécurité", async () => {
    rendrePage();
    await waitFor(() => screen.getByRole("button", { name: /payer/i }));
    fireEvent.click(screen.getByRole("radio", { name: /^Carte bancaire/ }));
    const numero = screen.getByLabelText("Numéro de carte (carte fictive de démonstration)");
    expect(numero).toHaveValue("4242 4242 4242 4242");
    expect(numero).toBeDisabled();
    expect(screen.getByText(/N'entrez jamais votre vraie carte ici/)).toBeTruthy();
    expect(screen.queryByText(/Paiement chiffré/)).toBeNull();
    expect(screen.queryByText(/Enregistrer cette carte/)).toBeNull();
  });

  it("Flouci est le moyen par défaut", async () => {
    rendrePage();
    await waitFor(() => screen.getByRole("button", { name: /payer/i }));
    expect(screen.getByRole("radio", { name: /Flouci/ })).toBeChecked();
    expect(screen.getAllByRole("radio")[0]).toHaveAccessibleName(/Flouci/);
  });

  it("Flouci branché : crée le paiement et ouvre la page de paiement de Flouci", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    mockLire.mockImplementation((chemin: string) =>
      Promise.resolve(chemin === "/paiements/flouci" ? { actif: true } : licenceDeTest),
    );
    mockCreer.mockResolvedValue({ payment_id: "PAYtest123", lien: "https://checkout.flouci.com/eterna/PAYtest123" });
    rendrePage();
    expect(await screen.findByText(/page de paiement sécurisée de Flouci/)).toBeTruthy();
    expect(screen.getByText(/vos données bancaires sont saisies chez Flouci, jamais sur Eterna\.$/)).toBeTruthy();
    expect(screen.getByText(/Paiement par Flouci, en mode test/)).toBeTruthy();
    expect(screen.queryByText(/Paiement simulé pour la démo/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /payer/i }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.flouci.com/eterna/PAYtest123"));
    expect(mockCreer).toHaveBeenCalledWith("/licences/licence-uuid-b5/paiement/flouci", {});
    expect(sessionStorage.getItem("eterna:flouci:licence-uuid-b5")).toBe("PAYtest123");
    vi.unstubAllGlobals();
  });

  it("redirige vers /licences/:id/confirmation (B6) après le paiement", async () => {
    rendrePage();

    await waitFor(() => screen.getByRole("button", { name: /payer/i }));
    fireEvent.click(screen.getByRole("button", { name: /payer/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/licences/licence-uuid-b5/confirmation");
    });
  });

  it("affiche l'état erreur si le chargement échoue", async () => {
    mockLire.mockRejectedValue(new Error("Erreur serveur."));
    rendrePage();

    await waitFor(() => {
      // EtatEcran erreur contient « Réessayer »
      expect(screen.getByRole("button", { name: /réessayer/i })).toBeTruthy();
    });
  });

  it("affiche un message d'erreur de paiement si l'API de paiement échoue", async () => {
    mockCreer.mockRejectedValue(new Error("Paiement refusé."));
    rendrePage();

    await waitFor(() => screen.getByRole("button", { name: /payer/i }));
    fireEvent.click(screen.getByRole("button", { name: /payer/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });
  });

  it("redirige vers /connexion si l'utilisateur n'est pas connecté", () => {
    rendrePage(false);
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining("/connexion"),
    );
  });
});
