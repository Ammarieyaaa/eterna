/**
 * Retour de Flouci : la licence n'est activée que si l'API confirme auprès de Flouci.
 */
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockReplace = vi.fn();
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const { mockCreer, ErreurApiMock } = vi.hoisted(() => {
  class ErreurApiMock extends Error {
    code: string;
    statut: number;
    constructor(code: string, statut: number, message: string) {
      super(message);
      this.code = code;
      this.statut = statut;
    }
  }
  return { mockCreer: vi.fn(), ErreurApiMock };
});
vi.mock("@/lib/api", () => ({ api: { creer: mockCreer }, ErreurApi: ErreurApiMock }));

import { PageRetourFlouciClient } from "./PageRetourFlouciClient";

function rendre(props: Partial<React.ComponentProps<typeof PageRetourFlouciClient>> = {}) {
  return render(
    <PageRetourFlouciClient licenceId="l1" issue="succes" paymentIdAdresse={null} connecte {...props} />,
  );
}

describe("Retour de Flouci", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it("confirme auprès de l'API avec l'identifiant gardé, puis ouvre la confirmation", async () => {
    sessionStorage.setItem("eterna:flouci:l1", "PAYtest123");
    mockCreer.mockResolvedValue({});
    rendre();
    expect(screen.getByText(/Confirmation du paiement auprès de Flouci/)).toBeTruthy();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/licences/l1/confirmation"));
    expect(mockCreer).toHaveBeenCalledWith("/licences/l1/paiement/flouci/confirmation", { payment_id: "PAYtest123" });
    expect(sessionStorage.getItem("eterna:flouci:l1")).toBeNull();
  });

  it("l'identifiant de l'adresse de retour sert aussi", async () => {
    mockCreer.mockResolvedValue({});
    rendre({ paymentIdAdresse: "PAYadresse" });
    await waitFor(() =>
      expect(mockCreer).toHaveBeenCalledWith("/licences/l1/paiement/flouci/confirmation", { payment_id: "PAYadresse" }),
    );
  });

  it("paiement refusé : message clair et retour au paiement, licence non activée", async () => {
    sessionStorage.setItem("eterna:flouci:l1", "PAYtest123");
    mockCreer.mockRejectedValue(
      new ErreurApiMock("autre", 402, "Le paiement Flouci n'a pas abouti : aucun montant n'a été débité."),
    );
    rendre({ issue: "echec" });
    expect(await screen.findByRole("alert")).toHaveTextContent("aucun montant n'a été débité");
    expect(screen.getByRole("link", { name: "Revenir au paiement" })).toHaveAttribute("href", "/paiement/l1");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("paiement encore en cours : « Réessayer »", async () => {
    sessionStorage.setItem("eterna:flouci:l1", "PAYtest123");
    mockCreer.mockRejectedValue(new ErreurApiMock("conflit", 409, "Le paiement Flouci est encore en cours."));
    rendre();
    expect(await screen.findByText(/n'a pas encore confirmé le paiement/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Réessayer/ })).toBeTruthy();
  });

  it("aucun identifiant : rien n'est confirmé", async () => {
    rendre({ issue: "echec" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Aucun montant n'a été débité");
    expect(mockCreer).not.toHaveBeenCalled();
  });
});
