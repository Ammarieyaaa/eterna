/**
 * Tests de la page Mes archives (C2).
 */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const routerPushMock = vi.fn();
let mockSearchParamQ: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: routerPushMock,
  }),
  useSearchParams: () => ({
    get: (cle: string) => (cle === "q" ? mockSearchParamQ : null),
    toString: () => (mockSearchParamQ ? `q=${encodeURIComponent(mockSearchParamQ)}` : ""),
  }),
  usePathname: () => "/archiveur/archives",
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...mod,
    requete: vi.fn(),
  };
});

import { PageMesArchivesClient, type ArchiveResume } from "./PageMesArchivesClient";
import { requete, ErreurApi } from "@/lib/api";

const archivesExemples: ArchiveResume[] = [
  {
    id: "arch-1",
    titre: "Marché central de Tunis",
    lieu: "Tunis",
    annee: 1974,
    langues: ["ar"],
    statut: "a_verifier",
    duree_s: 754, // 12 min 34 s
    empreinte_sha256: "abc1",
    options_ia: {},
    droits_detenus: true,
    accord_personnes: true,
    cree_le: "2026-11-18T10:00:00Z",
    licences_vendues: 3,
    revenus_millimes: 189000, // 189 DT
  },
  {
    id: "arch-2",
    titre: "Fête des moissons",
    lieu: "Béja",
    annee: 1968,
    langues: ["ar", "fr"],
    statut: "publiee",
    duree_s: 1800, // 30 min
    empreinte_sha256: "abc2",
    options_ia: {},
    droits_detenus: true,
    accord_personnes: true,
    cree_le: "2026-11-15T09:00:00Z",
    licences_vendues: 12,
    revenus_millimes: 720000, // 720 DT
  },
  {
    id: "arch-3",
    titre: "Discours historique",
    lieu: "Carthage",
    annee: 1957,
    langues: ["ar"],
    statut: "bloquee",
    motif_blocage: "accord manquant",
    duree_s: 240, // 4 min
    empreinte_sha256: "abc3",
    options_ia: {},
    droits_detenus: true,
    accord_personnes: false,
    cree_le: "2026-11-10T08:00:00Z",
    licences_vendues: 0,
    revenus_millimes: 0,
  },
  {
    id: "arch-4",
    titre: "Enregistrement sonore Radio Sfax",
    lieu: "Sfax",
    annee: 1982,
    langues: ["ar"],
    statut: "en_preparation",
    duree_s: 45, // 45 s
    empreinte_sha256: "abc4",
    options_ia: {},
    droits_detenus: true,
    accord_personnes: true,
    cree_le: "2026-11-18T11:00:00Z",
    licences_vendues: 0,
    revenus_millimes: 0,
  },
];

describe("PageMesArchivesClient – Mes archives (C2)", () => {
  beforeEach(() => {
    mockSearchParamQ = null;
    routerPushMock.mockClear();
    vi.clearAllMocks();
  });

  it("affiche la liste des archives avec statuts, durées, licences et revenus", async () => {
    vi.mocked(requete).mockResolvedValueOnce(archivesExemples);

    render(<PageMesArchivesClient />);

    // Vérifie le chargement initial puis la liste
    expect(await screen.findByRole("heading", { level: 1, name: "Mes archives" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Déposer une archive" })).toHaveAttribute(
      "href",
      "/archiveur/deposer",
    );

    // Titres présents
    expect(screen.getByText("Marché central de Tunis")).toBeInTheDocument();
    expect(screen.getByText("Fête des moissons")).toBeInTheDocument();
    expect(screen.getByText("Discours historique")).toBeInTheDocument();
    expect(screen.getByText("Enregistrement sonore Radio Sfax")).toBeInTheDocument();

    // Badges de statuts
    expect(screen.getByText("À vérifier")).toBeInTheDocument();
    expect(screen.getByText("Publiée")).toBeInTheDocument();
    expect(screen.getByText("Bloquée")).toBeInTheDocument();
    expect(screen.getByText("En préparation")).toBeInTheDocument();

    // Motif du blocage visible (critère d'acceptation éthique & fonctionnel)
    expect(screen.getByText("accord manquant")).toBeInTheDocument();

    // Durées formatées
    expect(screen.getByText("12 min 34 s")).toBeInTheDocument();
    expect(screen.getByText("30 min")).toBeInTheDocument();
    expect(screen.getByText("4 min")).toBeInTheDocument();
    expect(screen.getByText("45 s")).toBeInTheDocument();

    // Licences et revenus
    expect(screen.getByText("189 DT")).toBeInTheDocument();
    expect(screen.getByText("720 DT")).toBeInTheDocument();
  });

  it("oriente vers la bonne destination selon le statut de l'archive", async () => {
    vi.mocked(requete).mockResolvedValueOnce(archivesExemples);

    render(<PageMesArchivesClient />);

    // Attendre le chargement
    await screen.findByText("Marché central de Tunis");

    // a_verifier -> /archiveur/archives/arch-1/verifier/sequences
    const lienVerifier = screen.getByRole("link", {
      name: "Vérifier l'archive « Marché central de Tunis »",
    });
    expect(lienVerifier).toHaveAttribute(
      "href",
      "/archiveur/archives/arch-1/verifier/sequences",
    );

    // publiee -> /archiveur/archives/arch-2/publiee
    const lienVoir = screen.getByRole("link", {
      name: "Voir l'archive « Fête des moissons »",
    });
    expect(lienVoir).toHaveAttribute("href", "/archiveur/archives/arch-2/publiee");

    // en_preparation -> /archiveur/archives/arch-4/preparation
    const lienSuivre = screen.getByRole("link", {
      name: "Suivre l'archive « Enregistrement sonore Radio Sfax »",
    });
    expect(lienSuivre).toHaveAttribute(
      "href",
      "/archiveur/archives/arch-4/preparation",
    );
  });

  it("gère la recherche locale et met à jour l'URL", async () => {
    vi.mocked(requete).mockResolvedValueOnce(archivesExemples);
    const user = userEvent.setup();

    render(<PageMesArchivesClient />);

    await screen.findByText("Marché central de Tunis");

    const champ = screen.getByRole("searchbox", { name: "Rechercher dans mes archives" });
    await user.type(champ, "Tunis{enter}");

    expect(routerPushMock).toHaveBeenCalledWith("/archiveur/archives?q=Tunis");
  });

  it("affiche l'état vide quand l'archiveur n'a aucune archive déposée", async () => {
    vi.mocked(requete).mockResolvedValueOnce([]);

    render(<PageMesArchivesClient />);

    expect(
      await screen.findByText("Vous n'avez pas encore déposé d'archive."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Déposer une première archive" }),
    ).toHaveAttribute("href", "/archiveur/deposer");
  });

  it("affiche l'état vide spécifique quand la recherche ne donne aucun résultat", async () => {
    mockSearchParamQ = "InexistantXYZ";
    vi.mocked(requete).mockResolvedValueOnce([]);
    const user = userEvent.setup();

    render(<PageMesArchivesClient />);

    expect(
      await screen.findByText("Aucune archive ne correspond à votre recherche « InexistantXYZ »."),
    ).toBeInTheDocument();

    const boutonEffacer = screen.getByRole("button", { name: "Effacer la recherche" });
    await user.click(boutonEffacer);

    expect(routerPushMock).toHaveBeenCalledWith("/archiveur/archives");
  });

  it("affiche un état d'erreur avec bouton Réessayer en cas d'échec API", async () => {
    vi.mocked(requete).mockRejectedValueOnce(
      new ErreurApi("serveur", 500, "Erreur serveur lors de la récupération des archives."),
    );

    render(<PageMesArchivesClient />);

    expect(
      await screen.findByText("Erreur serveur lors de la récupération des archives."),
    ).toBeInTheDocument();

    const boutonReessayer = screen.getByRole("button", { name: "Réessayer" });
    expect(boutonReessayer).toBeInTheDocument();

    // Simuler le succès lors du clic sur Réessayer
    vi.mocked(requete).mockResolvedValueOnce(archivesExemples);
    const user = userEvent.setup();
    await user.click(boutonReessayer);

    await waitFor(() => {
      expect(screen.getByText("Marché central de Tunis")).toBeInTheDocument();
    });
  });
});
