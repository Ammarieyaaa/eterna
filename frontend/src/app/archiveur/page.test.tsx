/** C1 · Tableau de bord : indicateurs de l'API, archives en préparation, séquences à vérifier, états. */

import { render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFormats } from "@/lib/formats";
import { TableauDeBordClient } from "./TableauDeBordClient";

const RESUME = {
  secondes_archives: 151200,
  secondes_archives_semaine: 21600,
  sequences_publiees: 318,
  sequences_publiees_semaine: 12,
  sequences_a_verifier: 2,
  revenus_mois_millimes: 1260000,
  part_archiveur_pourcent: 80,
};

const ARCHIVES = [
  {
    id: "a1",
    titre: "Souk el Attarine, 1985",
    annee: 1985,
    lieu: "Tunis",
    langues: ["derja"],
    statut: "en_preparation",
    duree_s: 4320,
  },
  {
    id: "a2",
    titre: "Médina de Tunis, 1990",
    annee: 1990,
    lieu: "Tunis",
    langues: ["derja"],
    statut: "a_verifier",
    duree_s: 600,
  },
  {
    id: "a3",
    titre: "Archive publiée",
    annee: null,
    lieu: null,
    langues: [],
    statut: "publiee",
    duree_s: 60,
  },
];

function fausseApi(
  archives = ARCHIVES,
  preparation: unknown = { progression: 64 },
  verification: unknown[] = [],
  revenus: unknown = null,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) => {
      const u = String(url);
      if (u.endsWith("/comptes/moi"))
        return Promise.resolve(
          Response.json({
            nom: "Amel Haddad",
            organisation: "Fonds Mémoire du Sud",
          }),
        );
      if (u.endsWith("/archiveur/resume"))
        return Promise.resolve(Response.json(RESUME));
      if (u.endsWith("/archives"))
        return Promise.resolve(Response.json(archives));
      if (u.endsWith("/a1/preparation"))
        return Promise.resolve(Response.json(preparation));
      if (u.endsWith("/a2/verification"))
        return Promise.resolve(Response.json({ etapes: verification }));
      if (u.endsWith("/archiveur/revenus") && revenus)
        return Promise.resolve(Response.json(revenus));
      if (u.endsWith("/a2/sequences"))
        return Promise.resolve(
          Response.json([
            {
              id: "s1",
              numero: 1,
              titre: "L'ouverture du souk à l'aube",
              debut_s: 42,
              fin_s: 80,
            },
            { id: "s2", numero: 2, titre: null, debut_s: 195, fin_s: 219 },
          ]),
        );
      return Promise.resolve(new Response("{}", { status: 404 }));
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("C1 · tableau de bord", () => {
  it("une préparation interrompue le dit, avec son message et un lien pour relancer", async () => {
    fausseApi(ARCHIVES, {
      progression: 25,
      etapes: [
        {
          statut: "echouee",
          message: "Transcription : échec (modèle absent).",
        },
      ],
    });
    render(<TableauDeBordClient />);
    const lien = await screen.findByRole("link", {
      name: "Préparation interrompue : voir et relancer",
    });
    expect(lien).toHaveAttribute("href", "/archiveur/archives/a1/preparation");
    // Phrase lisible seulement : le détail technique reste sur la page de préparation.
    expect(screen.getByText("Transcription : échec")).toBeInTheDocument();
    expect(screen.queryByText(/modèle absent/)).not.toBeInTheDocument();
    expect(screen.queryByText(/En préparation, 25 %/)).not.toBeInTheDocument();
  });

  it("salue l'organisation et affiche les indicateurs de l'API", async () => {
    fausseApi();
    render(<TableauDeBordClient />);
    // On salue le représentant ; son organisation reste écrite à côté de la date.
    expect(
      await screen.findByRole("heading", { name: "Bonjour, Amel Haddad" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/· Fonds Mémoire du Sud$/)).toBeInTheDocument();
    expect(screen.getByText("42 h")).toBeInTheDocument();
    expect(screen.getByText("+6 h cette semaine")).toBeInTheDocument();
    expect(screen.getByText("318")).toBeInTheDocument();
    expect(screen.getByText("dont 12 cette semaine")).toBeInTheDocument();
    expect(screen.getByText("1 260 DT")).toBeInTheDocument();
    expect(screen.getByText("80 % de chaque licence")).toBeInTheDocument();
  });

  it("archives en préparation avec leur avancement, séquences prêtes à vérifier", async () => {
    fausseApi();
    render(<TableauDeBordClient />);
    expect(await screen.findByText("En préparation, 64 %")).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", {
        name: "Préparation de Souk el Attarine, 1985",
      }),
    ).toHaveAttribute("aria-valuenow", "64");
    // La pellicule : une vignette par séquence, nommée par son titre (ou son numéro).
    expect(
      screen.getByRole("list", { name: "Séquences de Médina de Tunis, 1990" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /L'ouverture du souk à l'aube, à 00:42/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Séquence 2, à 03:15/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Non relu")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Vérifier ?: Médina de Tunis, 1990$/ }),
    ).toHaveAttribute("href", "/archiveur/archives/a2/verifier/sequences");
    expect(
      screen.getByText("Rien n'est publié sans votre validation."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Archive publiée")).not.toBeInTheDocument();
  });

  it("le fil d'étapes dit ce qui est fait et mène à l'étape suivante", async () => {
    fausseApi(ARCHIVES, { progression: 64 }, [
      {
        etape: "sequences",
        libelle: "Séquences",
        requise: true,
        validee: true,
        detail: null,
      },
      {
        etape: "titres",
        libelle: "Titres",
        requise: true,
        validee: false,
        detail: null,
      },
      {
        etape: "sous_titres",
        libelle: "Sous-titres",
        requise: false,
        validee: false,
        detail: null,
      },
    ]);
    render(<TableauDeBordClient />);
    expect(
      await screen.findByRole("img", { name: "1 étape validée sur 2" }),
    ).toBeInTheDocument();
    const fil = screen.getByRole("list", { name: "Étapes de la vérification" });
    expect(fil).toHaveTextContent("Séquences : validée");
    expect(fil).toHaveTextContent("Titres et descriptions : prochaine étape");
    expect(fil).not.toHaveTextContent("Sous-titres"); // étape non demandée au dépôt
    expect(
      screen.getByRole("link", {
        name: /^Continuer la vérification ?: Médina de Tunis, 1990$/,
      }),
    ).toHaveAttribute("href", "/archiveur/archives/a2/verifier/titres");
  });

  it("revenus : partage 80 / 20 du mois et courbe des 30 derniers jours", async () => {
    const aujourdhui = new Date().toISOString();
    fausseApi(ARCHIVES, { progression: 64 }, [], {
      ce_mois_ci_millimes: 63000,
      licences_vendues_mois: 1,
      prochain_virement_date: aujourdhui,
      prochain_virement_texte: "1er décembre",
      part_archiveur_pourcent: 80,
      lignes: [
        {
          id: "l1",
          date: aujourdhui,
          sequence_id: "s1",
          sequence_titre: "Le marché du samedi",
          vignette_url: null,
          usage: "documentaire",
          prix_millimes: 90000,
          part_archiveur_millimes: 63000,
          part_eterna_millimes: 27000,
        },
      ],
    });
    render(<TableauDeBordClient />);
    expect(
      await screen.findByRole("img", {
        name: /Partage des 90 DT de licences du mois : 80 % pour vous/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Prochain virement le")).toBeInTheDocument();
    expect(screen.getByText("Le marché du samedi")).toBeInTheDocument();
    // Le tableau caché du graphique reprend chaque jour (30 lignes + l'en-tête).
    const tableau = screen.getByRole("table", {
      name: "Vos revenus par jour, sur les 30 derniers jours",
    });
    expect(tableau.querySelectorAll("tbody tr")).toHaveLength(30);
  });

  it("rien en cours : phrases utiles", async () => {
    fausseApi([]);
    render(<TableauDeBordClient />);
    expect(
      await screen.findByText(/Aucune archive en préparation/),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Rien à vérifier pour l'instant."),
    ).toBeInTheDocument();
  });

  it("erreur : message et « Réessayer »", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 500 })),
    );
    render(<TableauDeBordClient />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fausseApi();
    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("318")).toBeInTheDocument();
  });

  it("heures lisibles", () => {
    const { heures } = renderHook(() => useFormats()).result.current;
    expect(heures(1800)).toBe("30 min");
    expect(heures(3600)).toBe("1 h");
    expect(heures(5400)).toBe("1,5 h");
  });
});
