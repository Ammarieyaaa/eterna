/**
 * Tests de l'écran Code de sécurité de l'équipe Eterna (A4).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, refresh: refreshMock, push: vi.fn() }),
  usePathname: () => "/equipe/code",
}));

import { PageCodeEquipeClient } from "@/app/(compte)/equipe/code/PageCodeEquipeClient";
import { suiteAdmin } from "@/app/(compte)/equipe/code/suite";
import { api, ErreurApi } from "@/lib/api";

const ENVOI = { expire_dans_s: 600, telephone_fin: "117", mode_demo: false, code: null };

function cases() {
  return screen.getAllByRole("textbox", { name: /Chiffre \d sur 6/ }) as HTMLInputElement[];
}

describe("PageCodeEquipeClient – Code de sécurité (A4)", () => {
  beforeEach(() => {
    replaceMock.mockClear();
    refreshMock.mockClear();
    vi.restoreAllMocks();
  });

  it("affiche les textes de la maquette et envoie le code à l'ouverture", async () => {
    const creer = vi.spyOn(api, "creer").mockResolvedValueOnce(ENVOI);
    render(<PageCodeEquipeClient suite="/admin" />);

    expect(screen.getByRole("heading", { name: "Code de sécurité" })).toBeInTheDocument();
    expect(await screen.findByText(/Entrez le code envoyé par e-mail/)).toBeInTheDocument();
    expect(screen.getByText(/Ce compte fait partie de l'équipe Eterna/)).toBeInTheDocument();
    expect(cases()).toHaveLength(6);
    expect(screen.getByRole("button", { name: "Valider" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Renvoyer le code" })).toBeInTheDocument();
    expect(screen.getByText(/Chaque connexion est inscrite au journal/)).toBeInTheDocument();
    expect(creer).toHaveBeenCalledWith("/comptes/code");
  });

  it("répartit un code collé dans les 6 cases et le valide", async () => {
    const utilisateur = userEvent.setup();
    const creer = vi
      .spyOn(api, "creer")
      .mockResolvedValueOnce(ENVOI)
      .mockResolvedValueOnce({ statut: "valide", destination: "/admin" });
    render(<PageCodeEquipeClient suite="/admin/journal" />);
    await screen.findByText(/Entrez le code envoyé par e-mail/);

    await utilisateur.click(cases()[0]!);
    await utilisateur.paste("482 913");
    expect(cases().map((c) => c.value).join("")).toBe("482913");

    await utilisateur.click(screen.getByRole("button", { name: "Valider" }));
    expect(creer).toHaveBeenLastCalledWith("/comptes/code/verification", { code: "482913" });
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/admin/journal"));
  });

  it("saisie au clavier : chaque chiffre passe à la case suivante, retour arrière revient", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce(ENVOI);
    render(<PageCodeEquipeClient suite="/admin" />);
    await screen.findByText(/Entrez le code envoyé par e-mail/);

    await utilisateur.click(cases()[0]!);
    await utilisateur.keyboard("12a3");
    expect(cases().map((c) => c.value)).toEqual(["1", "2", "3", "", "", ""]);
    expect(document.activeElement).toBe(cases()[3]);

    await utilisateur.keyboard("{Backspace}");
    expect(document.activeElement).toBe(cases()[2]);
    expect(cases()[2]!.value).toBe("");
  });

  it("code faux : message, cases vidées ; après 5 essais, Valider est bloqué", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer")
      .mockResolvedValueOnce(ENVOI)
      .mockRejectedValueOnce(new ErreurApi("invalide", 400, "Code incorrect. Il reste 4 essais."))
      .mockRejectedValueOnce(new ErreurApi("trop_de_requetes", 429, "Trop d'essais : demandez un nouveau code."));
    render(<PageCodeEquipeClient suite="/admin" />);
    await screen.findByText(/Entrez le code envoyé par e-mail/);

    await utilisateur.click(cases()[0]!);
    await utilisateur.paste("111111");
    await utilisateur.click(screen.getByRole("button", { name: "Valider" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Il reste 4 essais");
    expect(cases().every((c) => c.value === "")).toBe(true);

    await utilisateur.click(cases()[0]!);
    await utilisateur.paste("222222");
    await utilisateur.click(screen.getByRole("button", { name: "Valider" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Trop d'essais");
    expect(screen.getByRole("button", { name: "Valider" })).toBeDisabled();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("exige les 6 chiffres avant d'appeler l'API", async () => {
    const utilisateur = userEvent.setup();
    const creer = vi.spyOn(api, "creer").mockResolvedValueOnce(ENVOI);
    render(<PageCodeEquipeClient suite="/admin" />);
    await screen.findByText(/Entrez le code envoyé par e-mail/);

    await utilisateur.click(cases()[0]!);
    await utilisateur.keyboard("123");
    await utilisateur.click(screen.getByRole("button", { name: "Valider" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Entrez les 6 chiffres du code.");
    expect(creer).toHaveBeenCalledTimes(1);
  });

  it("mode démo : le code simulé est prérempli et annoncé", async () => {
    vi.spyOn(api, "creer").mockResolvedValueOnce({ ...ENVOI, mode_demo: true, code: "482913" });
    render(<PageCodeEquipeClient suite="/admin" />);
    expect(await screen.findByText(/Mode démo : code simulé/)).toBeInTheDocument();
    expect(cases().map((c) => c.value).join("")).toBe("482913");
  });

  it("erreur d'envoi : message en français et « Réessayer »", async () => {
    const utilisateur = userEvent.setup();
    vi.spyOn(api, "creer")
      .mockRejectedValueOnce(new ErreurApi("serveur", 503, "L'envoi de SMS n'est pas encore branché."))
      .mockResolvedValueOnce(ENVOI);
    render(<PageCodeEquipeClient suite="/admin" />);
    expect(await screen.findByText(/L'envoi de SMS/)).toBeInTheDocument();

    await utilisateur.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText(/Entrez le code envoyé par e-mail/)).toBeInTheDocument();
  });

  it("session expirée : retour à la connexion", async () => {
    vi.spyOn(api, "creer").mockRejectedValueOnce(new ErreurApi("non_connecte", 401));
    render(<PageCodeEquipeClient suite="/admin" />);
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith(expect.stringMatching(/^\/connexion\?suite=/)));
  });

  it("n'accepte comme suite qu'une page de l'espace admin", () => {
    expect(suiteAdmin("/admin/journal")).toBe("/admin/journal");
    expect(suiteAdmin("/admin")).toBe("/admin");
    expect(suiteAdmin("https://exemple.org")).toBe("/admin");
    expect(suiteAdmin("//exemple.org/admin")).toBe("/admin");
    expect(suiteAdmin("/administrateur-pirate")).toBe("/admin");
    expect(suiteAdmin(undefined)).toBe("/admin");
  });
});
