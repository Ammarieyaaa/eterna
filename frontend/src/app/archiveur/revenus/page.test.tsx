/** C12 · Page Revenus de l'archiveur : indicateurs, tableau des licences, transparence 70/30, export CSV. */

import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  useTextesRevenus,
  type LigneRevenu,
  type RevenusArchiveur,
} from "@/lib/revenus";
import { PageRevenusClient } from "./PageRevenusClient";

const REVENUS_EXEMPLE: RevenusArchiveur = {
  ce_mois_ci_millimes: 1260000, // 1 260 DT
  licences_vendues_mois: 18,
  prochain_virement_date: "2026-12-01T00:00:00+00:00",
  prochain_virement_texte: "1er décembre",
  part_archiveur_pourcent: 70,
  lignes: [
    {
      id: "lic-1",
      date: "2026-11-18T10:00:00+00:00",
      sequence_id: "seq-1",
      sequence_titre: "Cortège de mariage",
      vignette_url: "https://exemple.org/vignette1.jpg",
      usage: "documentaire",
      prix_millimes: 90000,
      part_archiveur_millimes: 63000,
      part_eterna_millimes: 27000,
    },
    {
      id: "lic-2",
      date: "2026-11-17T14:30:00+00:00",
      sequence_id: "seq-2",
      sequence_titre: "Les musiciens arrivent",
      vignette_url: null,
      usage: "documentaire",
      prix_millimes: 120000,
      part_archiveur_millimes: 84000,
      part_eterna_millimes: 36000,
    },
    {
      id: "lic-3",
      date: "2026-11-15T09:15:00+00:00",
      sequence_id: "seq-3",
      sequence_titre: "Toute la rue suit la mariée",
      vignette_url: null,
      usage: "reseaux",
      prix_millimes: 40000,
      part_archiveur_millimes: 28000,
      part_eterna_millimes: 12000,
    },
    {
      id: "lic-4",
      date: "2026-11-12T16:00:00+00:00",
      sequence_id: "seq-4",
      sequence_titre: "Cortège de mariage",
      vignette_url: null,
      usage: "education",
      prix_millimes: 0,
      part_archiveur_millimes: 0,
      part_eterna_millimes: 0,
    },
  ],
};

function repondre(corps: unknown, statut = 200) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(corps, { status: statut })));
}

afterEach(() => vi.unstubAllGlobals());

describe("C12 · Revenus de l'archiveur", () => {
  it("affiche les indicateurs et le tableau fidèle à la maquette C12", async () => {
    repondre(REVENUS_EXEMPLE);
    render(<PageRevenusClient />);

    // Titre et bouton d'export
    expect(await screen.findByRole("heading", { name: "Revenus", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Télécharger le relevé" })).toBeInTheDocument();

    // 3 cartes indicateurs
    expect(screen.getByText("Ce mois-ci")).toBeInTheDocument();
    expect(screen.getByText("1 260 DT")).toBeInTheDocument();
    expect(screen.getByText("votre part de 70 %")).toBeInTheDocument();

    expect(screen.getByText("Licences vendues")).toBeInTheDocument();
    expect(screen.getByText("18")).toBeInTheDocument();
    expect(screen.getByText("ce mois-ci")).toBeInTheDocument();

    expect(screen.getByText("Prochain virement")).toBeInTheDocument();
    expect(screen.getByText("1er décembre")).toBeInTheDocument();
    // Paiements simulés : la carte ne doit jamais laisser croire à un vrai virement.
    expect(screen.getByText("Mode démo : aucun virement réel n'est effectué.")).toBeInTheDocument();

    // Section tableau
    expect(screen.getByRole("heading", { name: "Dernières licences vendues", level: 2 })).toBeInTheDocument();

    // Vérifier les en-têtes
    expect(screen.getByRole("columnheader", { name: "Date" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Séquence" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Usage" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Prix" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Votre part" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Part Eterna" })).toBeInTheDocument();

    // Vérifier les lignes
    expect(screen.getByText("18 nov.")).toBeInTheDocument();
    expect(screen.getAllByText("Cortège de mariage")).toHaveLength(2);
    expect(screen.getByText("Les musiciens arrivent")).toBeInTheDocument();
    expect(screen.getByText("Toute la rue suit la mariée")).toBeInTheDocument();

    // Transparence 70 / 30
    expect(screen.getByText("90 DT")).toBeInTheDocument();
    expect(screen.getByText("63 DT")).toBeInTheDocument();
    expect(screen.getByText("27 DT")).toBeInTheDocument();

    expect(screen.getByText("120 DT")).toBeInTheDocument();
    expect(screen.getByText("84 DT")).toBeInTheDocument();
    expect(screen.getByText("36 DT")).toBeInTheDocument();

    expect(screen.getByText("40 DT")).toBeInTheDocument();
    expect(screen.getByText("28 DT")).toBeInTheDocument();
    expect(screen.getByText("12 DT")).toBeInTheDocument();

    // Gratuit pour éducation
    expect(screen.getByText("Gratuit")).toBeInTheDocument();

    // Phrase informative éducation
    expect(
      screen.getByText("Les licences gratuites pour l'éducation ne rapportent rien, mais elles font connaître vos archives."),
    ).toBeInTheDocument();
  });

  it("génère et télécharge le fichier CSV lors du clic", async () => {
    repondre(REVENUS_EXEMPLE);
    const user = userEvent.setup();

    // Espionner URL.createObjectURL et URL.revokeObjectURL
    const fakeUrl = "blob:http://localhost/fake-uuid";
    const createObjectUrlMock = vi.fn().mockReturnValue(fakeUrl);
    const revokeObjectUrlMock = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: createObjectUrlMock,
      revokeObjectURL: revokeObjectUrlMock,
    });

    render(<PageRevenusClient />);
    const bouton = await screen.findByRole("button", { name: "Télécharger le relevé" });
    await user.click(bouton);

    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledTimes(1);
  });

  it("affiche l'état vide quand aucune licence n'a été vendue", async () => {
    repondre({
      ...REVENUS_EXEMPLE,
      ce_mois_ci_millimes: 0,
      licences_vendues_mois: 0,
      lignes: [],
    });

    render(<PageRevenusClient />);
    expect(await screen.findByText("Aucune licence vendue pour le moment.")).toBeInTheDocument();
    expect(screen.getByText("0 DT")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Télécharger le relevé" })).toBeDisabled();
  });

  it("affiche l'état d'erreur avec Réessayer", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Erreur serveur" }), { status: 500 }))
      .mockResolvedValueOnce(Response.json(REVENUS_EXEMPLE, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PageRevenusClient />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByRole("heading", { name: "Revenus", level: 1 })).toBeInTheDocument();
  });

  it("valide les utilitaires de formatage et d'export CSV", () => {
    const { montant: formaterMontantDT, dateCourte: formaterDateCourte, csv: genererCsvRevenus } = renderHook(() =>
      useTextesRevenus(),
    ).result.current;
    expect(formaterMontantDT(90000)).toBe("90 DT");
    expect(formaterMontantDT(0)).toBe("Gratuit");
    expect(formaterMontantDT(0, false)).toBe("0 DT");
    expect(formaterMontantDT(63500)).toBe("63,500 DT");

    expect(formaterDateCourte("2026-11-18T10:00:00Z")).toBe("18 nov.");
    expect(formaterDateCourte("2026-01-05T10:00:00Z")).toBe("5 janv.");

    const lignes: LigneRevenu[] = [
      {
        id: "1",
        date: "2026-11-18T00:00:00Z",
        sequence_id: "s1",
        sequence_titre: 'Mariage "traditionnel"',
        vignette_url: null,
        usage: "documentaire",
        prix_millimes: 90000,
        part_archiveur_millimes: 63000,
        part_eterna_millimes: 27000,
      },
    ];
    const csv = genererCsvRevenus(lignes);
    expect(csv.startsWith("\uFEFFDate;Séquence;Usage;Prix;Votre part;Part Eterna")).toBe(true);
    expect(csv).toContain('18 nov.;"Mariage ""traditionnel""";Documentaire;90 DT;63 DT;27 DT');
  });
});
