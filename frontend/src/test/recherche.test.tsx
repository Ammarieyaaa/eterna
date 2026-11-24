/** B2 · Résultats de recherche et B3 · Fiche séquence. */

import { render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const remplacer = vi.fn();
let recherche = "q=la+neige";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: remplacer, push: vi.fn() }),
  usePathname: () => "/recherche",
}));

import { FicheSequenceClient } from "@/app/(site)/sequences/[id]/FicheSequenceClient";
import { PageRecherche } from "@/app/(site)/recherche/PageRecherche";
import { Resultat } from "@/components/Resultat";
import { useFormats } from "@/lib/formats";
import {
  decouperPhrase,
  formaterPrix,
  formaterTimecode,
  type FicheSequence,
  type ResultatRecherche,
} from "@/lib/recherche";

const RESULTAT: ResultatRecherche = {
  id: "a1",
  titre: "Premier hiver à Montréal",
  lieu: "Montréal, Québec",
  annee: 1962,
  langue: "fr",
  duree_s: 100,
  phrase: "Ça faisait trois jours qu'il neigeait.",
  mots_communs: ["neigeait"],
  prix_des: 40000,
  gratuit_education: true,
  accord_personnes: true,
  personnes_filmees: 3,
  vignette: null,
};

function repondre(corps: unknown, statut = 200) {
  return vi.fn().mockResolvedValue(
    new Response(JSON.stringify(corps), {
      status: statut,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

beforeEach(() => {
  remplacer.mockClear();
  recherche = "q=la+neige";
});
afterEach(() => vi.unstubAllGlobals());

describe("formats", () => {
  it("durée, timecode, prix en millimes, ligne de métadonnées", () => {
    const f = renderHook(() => useFormats()).result.current;
    const formaterDuree = f.duree;
    const ligneMeta = f.meta;
    expect(formaterDuree(222)).toBe("3 min 42");
    expect(formaterDuree(38)).toBe("38 s");
    expect(formaterTimecode(34.9)).toBe("0:34");
    expect(f.prix(40000)).toBe("40 DT");
    expect(f.prix(42500)).toBe("42,500 DT");
    // Espace de l'équipe, encore en français : même écriture des montants.
    expect(formaterPrix(42500)).toBe("42,500 DT");
    expect(ligneMeta({ lieu: "Jacmel, Haïti", annee: 1985, langue: "ht", duree_s: 222 })).toBe(
      "Jacmel, Haïti, 1985, en créole haïtien, 3 min 42",
    );
  });

  it("découpe la phrase autour des mots communs, sans tenir compte de la casse", () => {
    expect(decouperPhrase("On dansait dans la Rue.", ["dansait", "rue"])).toEqual([
      { texte: "On ", gras: false },
      { texte: "dansait", gras: true },
      { texte: " dans la ", gras: false },
      { texte: "Rue", gras: true },
      { texte: ".", gras: false },
    ]);
  });
});

describe("Resultat", () => {
  it("affiche la phrase trouvée avec les mots communs en gras, le prix et l'accord", () => {
    render(<Resultat resultat={RESULTAT} connecte={false} retour="/recherche?q=la+neige" />);
    expect(screen.getByRole("link", { name: "Premier hiver à Montréal" })).toHaveAttribute("href", "/sequences/a1");
    expect(screen.getByText("neigeait").tagName).toBe("STRONG");
    expect(screen.getByText("dès 40 DT")).toBeInTheDocument();
    expect(screen.getByText("Gratuit pour l'éducation")).toBeInTheDocument();
    expect(screen.getByText("Accord des personnes filmées")).toBeInTheDocument();
    // Pas connecté : le favori mène à la connexion, puis revient ici.
    expect(screen.getByRole("link", { name: /aux favoris/ })).toHaveAttribute(
      "href",
      `/connexion?suite=${encodeURIComponent("/recherche?q=la+neige")}`,
    );
  });
});

describe("PageRecherche (B2)", () => {
  it("interroge l'API avec les paramètres de l'URL et affiche les résultats", async () => {
    const fetch = repondre({ resultats: [RESULTAT], total: 1, page: 1, par_page: 20 });
    vi.stubGlobal("fetch", fetch);
    render(<PageRecherche connecte={false} recherche={recherche} />);

    expect(await screen.findByText("1 séquence trouvée")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/recherche?q=la+neige", expect.anything());
    expect(screen.getByText("Page 1 sur 1")).toBeInTheDocument();
  });

  it("aucun résultat : phrase utile et exemples", async () => {
    vi.stubGlobal("fetch", repondre({ resultats: [], total: 0, page: 1, par_page: 20 }));
    render(<PageRecherche connecte={false} recherche={recherche} />);
    expect(await screen.findByText("Aucune séquence ne correspond. Essayez d'autres mots.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "la neige à Montréal" })).toBeInTheDocument();
  });

  it("erreur : message et « Réessayer » relance la recherche", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValue(
        new Response(JSON.stringify({ resultats: [RESULTAT], total: 1, page: 1, par_page: 20 }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetch);
    render(<PageRecherche connecte={false} recherche={recherche} />);

    await userEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText("1 séquence trouvée")).toBeInTheDocument();
  });

  it("un filtre met à jour l'URL et revient en page 1", async () => {
    recherche = "q=la+neige&page=3";
    vi.stubGlobal("fetch", repondre({ resultats: [RESULTAT], total: 45, page: 3, par_page: 20 }));
    render(<PageRecherche connecte={false} recherche={recherche} />);
    await screen.findByText("45 séquences trouvées");

    await userEvent.click(screen.getByRole("checkbox", { name: "Maghreb" }));
    expect(remplacer).toHaveBeenCalledWith("/recherche?q=la+neige&region=Maghreb", { scroll: false });
  });

  it("filtré sur une archive (lien de C11) : transmis à l'API, retirable", async () => {
    recherche = "q=M%C3%A9dina&archive=a1";
    const fetch = repondre({ resultats: [RESULTAT], total: 1, page: 1, par_page: 20 });
    vi.stubGlobal("fetch", fetch);
    render(<PageRecherche connecte={false} recherche={recherche} />);

    await screen.findByText("1 séquence trouvée");
    expect(fetch).toHaveBeenCalledWith("/api/recherche?q=M%C3%A9dina&archive=a1", expect.anything());
    expect(screen.getByText("Seulement les séquences de cette archive.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Voir toutes les archives" }));
    expect(remplacer).toHaveBeenCalledWith("/recherche?q=M%C3%A9dina", { scroll: false });
  });

  it("sans recherche : propose des exemples, sans appeler l'API", () => {
    recherche = "";
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    render(<PageRecherche connecte={false} recherche={recherche} />);
    expect(screen.getByText(/Décrivez la scène que vous cherchez/)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });
});

const FICHE: FicheSequence = {
  id: "a1",
  titre: "Premier hiver à Montréal",
  description: null,
  lieu: "Montréal, Québec",
  annee: 1962,
  langues: ["fr"],
  duree_s: 100,
  archiveur: "Famille Tremblay",
  accord_personnes: true,
  personnes_filmees: 3,
  prix_des: 40000,
  gratuit_education: true,
  part_archiveur_pourcent: 80,
  transcription: {
    relue: true,
    verifiee_par: "Famille Tremblay",
    produite_par_ia: true,
    lignes: [
      { debut_s: 4, fin_s: 8, texte: "Ça faisait trois jours qu'il neigeait.", langue: "fr" },
      { debut_s: 9, fin_s: 14, texte: "On pouvait même pas sortir le char de la cour.", langue: "fr" },
    ],
  },
  droits: { peut: ["Utiliser dans un documentaire."], ne_peut_pas: ["Cloner une voix."] },
  apercu: "http://localhost:9000/derives/apercu.mp4",
  langues_sous_titres: ["en", "fr"],
  similaires: [],
};

describe("FicheSequenceClient (B3)", () => {
  it("affiche la fiche, la part de l'archiveur, la mention de vérification et le retrait", async () => {
    vi.stubGlobal("fetch", repondre(FICHE));
    render(<FicheSequenceClient id="a1" connecte={false} />);

    expect(await screen.findByRole("heading", { name: "Premier hiver à Montréal" })).toBeInTheDocument();
    expect(screen.getByText("40 DT")).toBeInTheDocument();
    expect(screen.getByText(/Famille Tremblay reçoit 80 % de chaque licence/)).toBeInTheDocument();
    expect(screen.getByText(/Texte proposé par l'IA et vérifié par Famille Tremblay/)).toBeInTheDocument();
    expect(screen.getByText("Les 3 personnes visibles ont donné leur accord.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Choisir une licence" })).toHaveAttribute("href", "/sequences/a1/licence");
    expect(screen.getByRole("link", { name: "Demander le retrait" })).toHaveAttribute("href", "/sequences/a1/retrait");
    expect(screen.getByText("Aperçu Eterna, basse qualité")).toBeInTheDocument();
  });

  it("clic sur une ligne de transcription : le lecteur va à ce timecode", async () => {
    vi.stubGlobal("fetch", repondre(FICHE));
    const lecture = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const { container } = render(<FicheSequenceClient id="a1" connecte={false} />);

    const transcription = await screen.findByRole("tabpanel");
    await userEvent.click(within(transcription).getByText(/On pouvait même pas sortir/));

    const video = container.querySelector("video")!;
    expect(video.currentTime).toBe(9);
    expect(lecture).toHaveBeenCalled();
    await waitFor(() =>
      expect(within(transcription).getByText(/On pouvait même pas sortir/).closest("button")).toHaveAttribute(
        "aria-current",
        "true",
      ),
    );
  });

  it("transcription non relue : le dit", async () => {
    vi.stubGlobal(
      "fetch",
      repondre({ ...FICHE, transcription: { ...FICHE.transcription, relue: false, verifiee_par: null } }),
    );
    render(<FicheSequenceClient id="a1" connecte={false} />);
    expect(await screen.findByText(/pas encore relu par l'archiveur/)).toBeInTheDocument();
  });

  it("séquence invisible : « Cette séquence n'est pas disponible. »", async () => {
    vi.stubGlobal("fetch", repondre({ detail: "Cette séquence n'est pas disponible." }, 404));
    render(<FicheSequenceClient id="a1" connecte={false} />);
    expect(await screen.findByText("Cette séquence n'est pas disponible.")).toBeInTheDocument();
  });
});
