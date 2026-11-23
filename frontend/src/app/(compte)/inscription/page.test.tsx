/**
 * Tests de la page Inscription (A2).
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const routerPushMock = vi.fn();
const routerRefreshMock = vi.fn();
let paramProfil: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: routerPushMock,
    refresh: routerRefreshMock,
  }),
  useSearchParams: () => ({
    get: (cle: string) => (cle === "profil" ? paramProfil : null),
  }),
  usePathname: () => "/inscription",
}));

import { PageInscriptionClient } from "@/app/(compte)/inscription/PageInscriptionClient";
import { api, ErreurApi } from "@/lib/api";

describe("PageInscriptionClient – Inscription (A2)", () => {
  beforeEach(() => {
    paramProfil = null;
    routerPushMock.mockClear();
    routerRefreshMock.mockClear();
    vi.restoreAllMocks();
  });

  it("affiche le titre, les choix de profil et les champs par défaut", () => {
    render(<PageInscriptionClient />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Créer un compte" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /Je cherche des archives/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: /Je dépose des archives/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Nom complet/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/E-mail/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mot de passe/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Créer mon compte" }),
    ).toBeDisabled();
  });

  it("présélectionne le profil archiveur si ?profil=archiveur est passé", () => {
    paramProfil = "archiveur";
    render(<PageInscriptionClient />);

    const radioArchiveur = screen.getByRole("radio", {
      name: /Je dépose des archives/i,
    });
    expect(radioArchiveur).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByLabelText(/Organisation ou fonds/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Numéro de téléphone/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Je garantis détenir les droits/i),
    ).toBeInTheDocument();
  });

  it("change les champs et cases quand on bascule de profil", async () => {
    const user = userEvent.setup();
    render(<PageInscriptionClient />);

    expect(
      screen.queryByLabelText(/Organisation ou fonds/i),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", { name: /Je dépose des archives/i }),
    );

    expect(screen.getByLabelText(/Organisation ou fonds/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Numéro de téléphone/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Je garantis détenir les droits/i),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", { name: /Je cherche des archives/i }),
    );
    expect(
      screen.queryByLabelText(/Organisation ou fonds/i),
    ).not.toBeInTheDocument();
  });

  it("active le bouton créateur seulement quand les 2 cases sont cochées", async () => {
    const user = userEvent.setup();
    render(<PageInscriptionClient />);

    const bouton = screen.getByRole("button", { name: "Créer mon compte" });
    expect(bouton).toBeDisabled();

    await user.click(
      screen.getByRole("checkbox", { name: /conditions d'utilisation/i }),
    );
    expect(bouton).toBeDisabled();

    await user.click(
      screen.getByRole("checkbox", { name: /politique de confidentialité/i }),
    );
    expect(bouton).not.toBeDisabled();
  });

  it("exige les 3 cases pour un archiveur dont la garantie des droits", async () => {
    const user = userEvent.setup();
    render(<PageInscriptionClient />);

    await user.click(
      screen.getByRole("radio", { name: /Je dépose des archives/i }),
    );

    const bouton = screen.getByRole("button", { name: "Créer mon compte" });
    const caseConditions = screen.getByRole("checkbox", {
      name: /conditions d'utilisation/i,
    });
    const caseConf = screen.getByRole("checkbox", {
      name: /politique de confidentialité/i,
    });
    const caseDroits = screen.getByRole("checkbox", {
      name: /Je garantis détenir les droits/i,
    });

    await user.click(caseConditions);
    await user.click(caseConf);
    expect(bouton).toBeDisabled();

    await user.click(caseDroits);
    expect(bouton).not.toBeDisabled();
  });

  it("inscrit un créateur et redirige vers /", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "uuid-1",
      email: "nadia@exemple.org",
      nom: "Nadia Benali",
      role: "createur",
    });

    render(<PageInscriptionClient />);

    await user.type(screen.getByLabelText(/Nom complet/i), "Nadia Benali");
    await user.type(screen.getByLabelText(/E-mail/i), "nadia@exemple.org");
    await user.type(screen.getByLabelText(/Mot de passe/i), "MotDePasse123!");
    await user.click(
      screen.getByRole("checkbox", { name: /conditions d'utilisation/i }),
    );
    await user.click(
      screen.getByRole("checkbox", { name: /politique de confidentialité/i }),
    );

    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(api.creer).toHaveBeenCalledWith("/comptes/inscription", {
      email: "nadia@exemple.org",
      mot_de_passe: "MotDePasse123!",
      nom: "Nadia Benali",
      role: "createur",
      conditions_acceptees: true,
      organisation: null,
      telephone: null,
      garantit_droits: false,
    });
    expect(routerPushMock).toHaveBeenCalledWith("/");
    expect(routerRefreshMock).toHaveBeenCalled();
  });

  it("après Google : adresse en lecture seule, sans mot de passe, envoie le jeton", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "uuid-g",
      email: "nadia@exemple.org",
      nom: "Nadia Benali",
      role: "createur",
    });

    render(<PageInscriptionClient google={{ jeton: "jeton-1", email: "nadia@exemple.org", nom: "Nadia Benali" }} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Compléter votre inscription");
    expect(screen.getByLabelText(/E-mail/i)).toHaveValue("nadia@exemple.org");
    expect(screen.getByLabelText(/E-mail/i)).toHaveAttribute("readonly");
    expect(screen.queryByLabelText(/Mot de passe/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Continuer avec Google/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /conditions d'utilisation/i }));
    await user.click(screen.getByRole("checkbox", { name: /politique de confidentialité/i }));
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(api.creer).toHaveBeenCalledWith("/comptes/google/inscription", {
      jeton: "jeton-1",
      nom: "Nadia Benali",
      role: "createur",
      conditions_acceptees: true,
      organisation: null,
      telephone: null,
      garantit_droits: false,
    });
    expect(routerPushMock).toHaveBeenCalledWith("/");
  });

  it("inscrit un archiveur et redirige vers /archiveur", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "creer").mockResolvedValueOnce({
      id: "uuid-2",
      email: "amel@exemple.org",
      nom: "Amel Haddad",
      role: "archiveur",
    });

    render(<PageInscriptionClient />);

    await user.click(
      screen.getByRole("radio", { name: /Je dépose des archives/i }),
    );
    await user.type(screen.getByLabelText(/Nom complet/i), "Amel Haddad");
    await user.type(screen.getByLabelText(/E-mail/i), "amel@exemple.org");
    await user.type(screen.getByLabelText(/Mot de passe/i), "MotDePasse123!");
    await user.type(
      screen.getByLabelText(/Organisation ou fonds/i),
      "Fonds Mémoire du Sud",
    );
    await user.type(
      screen.getByLabelText(/Numéro de téléphone/i),
      "+216 71 000 000",
    );

    await user.click(
      screen.getByRole("checkbox", { name: /conditions d'utilisation/i }),
    );
    await user.click(
      screen.getByRole("checkbox", { name: /politique de confidentialité/i }),
    );
    await user.click(
      screen.getByRole("checkbox", { name: /Je garantis détenir les droits/i }),
    );

    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(api.creer).toHaveBeenCalledWith("/comptes/inscription", {
      email: "amel@exemple.org",
      mot_de_passe: "MotDePasse123!",
      nom: "Amel Haddad",
      role: "archiveur",
      conditions_acceptees: true,
      organisation: "Fonds Mémoire du Sud",
      telephone: "+216 71 000 000",
      garantit_droits: true,
    });
    expect(routerPushMock).toHaveBeenCalledWith("/archiveur");
  });

  it("affiche une erreur si l'e-mail est déjà utilisé (409)", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "creer").mockRejectedValueOnce(
      new ErreurApi("conflit", 409, "Déjà enregistré"),
    );

    render(<PageInscriptionClient />);

    await user.type(screen.getByLabelText(/Nom complet/i), "Nadia Benali");
    await user.type(screen.getByLabelText(/E-mail/i), "existant@exemple.org");
    await user.type(screen.getByLabelText(/Mot de passe/i), "MotDePasse123!");
    await user.click(
      screen.getByRole("checkbox", { name: /conditions d'utilisation/i }),
    );
    await user.click(
      screen.getByRole("checkbox", { name: /politique de confidentialité/i }),
    );

    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));

    const alerte = screen.getByRole("alert");
    expect(alerte).toHaveTextContent("Cette adresse e-mail est déjà utilisée.");
  });
});

describe("courrielValide", () => {
  it("accepte une adresse complète et refuse les formes incomplètes", async () => {
    const { courrielValide } = await import("@/app/(compte)/inscription/PageInscriptionClient");
    expect(courrielValide("nadia.benali@exemple.org")).toBe(true);
    expect(courrielValide(" amel@fonds.tn ")).toBe(true);
    for (const faux of ["nadia", "nadia@", "nadia@exemple", "@exemple.org", "na dia@exemple.org", "nadia@exemple.o", "nadia@@exemple.org"]) {
      expect(courrielValide(faux), faux).toBe(false);
    }
  });
});
