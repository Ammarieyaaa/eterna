/** B7 · Télécharger la vidéo : options de l'API, choix envoyés, suivi puis liens, licence suspendue. */

import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INTERVALLE_SUIVI_MS, PageTelechargementClient, useTaille, type Options } from "./PageTelechargementClient";

const LICENCE = {
  id: "lic-1",
  numero: "ETR-2026-00001",
  sequence_id: "s1",
  usage: "documentaire",
  statut: "active",
  prix_millimes: 90000,
  part_archiveur_millimes: 63000,
  part_eterna_millimes: 27000,
  territoire: "monde entier",
  debut: "2026-11-18T00:00:00+00:00",
  fin: "2028-11-18T00:00:00+00:00",
  cree_le: "2026-11-18T00:00:00+00:00",
};

const OPTIONS: Options = {
  sequence_titre: "Premier hiver à Montréal",
  duree_s: 100,
  qualites: [
    { qualite: "originale", libelle: "Originale", taille_estimee_octets: 2_100_000_000 },
    { qualite: "1080p", libelle: "HD 1080p", taille_estimee_octets: 100_000_000 },
    { qualite: "720p", libelle: "Web 720p", taille_estimee_octets: 50_000_000 },
  ],
  sous_titres: { langues: ["fr"], modes: ["incrustes", "fichier", "sans"] },
  marge_s: 5,
  restauration_disponible: false,
};

function fausseApi(suivis: Array<Record<string, unknown>>, refus = false, options: Options = OPTIONS) {
  const envois: unknown[] = [];
  const file = [...suivis];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      const u = String(url);
      if (refus && u.endsWith("/options"))
        return Promise.resolve(Response.json({ detail: "Cette licence est suspendue : une personne filmée a demandé le retrait." }, { status: 403 }));
      if (init?.method === "POST") {
        envois.push(JSON.parse(String(init.body)));
        return Promise.resolve(Response.json({ tache_id: "t1" }, { status: 202 }));
      }
      if (u.endsWith("/options")) return Promise.resolve(Response.json(options));
      if (u.endsWith("/telechargement/t1")) return Promise.resolve(Response.json(file.length > 1 ? file.shift() : file[0]));
      return Promise.resolve(Response.json(LICENCE));
    }),
  );
  return envois;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("B7 · télécharger la vidéo", () => {
  it("options de l'API : qualités avec taille estimée, sous-titres incrustés en français par défaut", async () => {
    fausseApi([]);
    render(<PageTelechargementClient licenceId="lic-1" />);
    expect(await screen.findByText(/licence documentaire valable jusqu'au 18 novembre 2028/)).toBeInTheDocument();
    expect(screen.getByText("environ 2,1 Go")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /HD 1080p/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Incrustés dans l'image" })).toBeChecked();
    expect(screen.getByText(/Indisponible pour cette séquence/)).toBeInTheDocument();
  });

  it("source en basse définition : sans HD proposée, l'originale est choisie et envoyée", async () => {
    // L'API ne propose jamais une qualité supérieure à l'original (pas d'agrandissement).
    const envois = fausseApi([{ statut: "en_cours" }], false, {
      ...OPTIONS,
      qualites: [{ qualite: "originale", libelle: "Originale", taille_estimee_octets: 740_000 }],
    });
    render(<PageTelechargementClient licenceId="lic-1" />);
    const originale = await screen.findByRole("radio", { name: /Originale/ });
    expect(originale).toBeChecked();
    expect(screen.queryByRole("radio", { name: /HD 1080p/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Télécharger" }));
    await waitFor(() => expect(envois).toHaveLength(1));
    expect(envois[0]).toMatchObject({ qualite: "originale" });
  });

  it("envoie les choix, suit la préparation, puis donne les liens", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const envois = fausseApi([{ statut: "en_cours" }, { statut: "pret", liens: { video: "https://signe/v.mp4", srt: "https://signe/s.srt" } }]);
    const u = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<PageTelechargementClient licenceId="lic-1" />);
    await u.click(await screen.findByRole("radio", { name: /Web 720p/ }));
    await u.click(screen.getByRole("radio", { name: /Fichier séparé/ }));
    await u.click(screen.getByRole("radio", { name: /Avec 5 secondes/ }));
    await u.click(screen.getByRole("button", { name: "Télécharger" }));
    expect(envois[0]).toEqual({ qualite: "720p", sous_titres: "fichier", langue: "fr", marge: true, restauree: false });
    expect(await screen.findByText(/Découpe depuis l'original, sans le modifier/)).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVALLE_SUIVI_MS);
    });
    await waitFor(() => expect(screen.getByRole("link", { name: "Sous-titres (.srt)" })).toHaveAttribute("href", "https://signe/s.srt"));
    expect(assign).toHaveBeenCalledWith("https://signe/v.mp4");
  });

  it("version restaurée autorisée : case à cocher, traitements listés, envoyée avec les choix", async () => {
    const envois = fausseApi([{ statut: "en_cours" }], false, {
      ...OPTIONS,
      restauration_disponible: true,
      traitements_restauration: ["débruitage léger de l'image", "volume rendu constant"],
    });
    const u = userEvent.setup();
    render(<PageTelechargementClient licenceId="lic-1" />);
    await u.click(await screen.findByLabelText("Ajouter la version restaurée"));
    expect(screen.getByText(/débruitage léger de l'image, volume rendu constant/)).toBeInTheDocument();
    await u.click(screen.getByRole("button", { name: "Télécharger" }));
    expect(envois[0]).toMatchObject({ restauree: true });
  });

  it("licence suspendue : la raison et un lien vers Mon espace", async () => {
    fausseApi([], true);
    render(<PageTelechargementClient licenceId="lic-1" />);
    expect(await screen.findByText(/Cette licence est suspendue/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Voir mes licences" })).toHaveAttribute("href", "/mon-espace?onglet=licences");
  });

  it("échec de la préparation : message", async () => {
    fausseApi([{ statut: "echec", message: "La préparation du fichier a échoué. Réessayez." }]);
    render(<PageTelechargementClient licenceId="lic-1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Télécharger" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("La préparation du fichier a échoué.");
  });

  it("tailles lisibles", () => {
    const taille = renderHook(() => useTaille()).result.current;
    expect(taille(640_000_000)).toBe("environ 640 Mo");
    expect(taille(2_100_000_000)).toBe("environ 2,1 Go");
    expect(taille(null)).toBe("taille inconnue");
  });
});
