/** B4 · Choisir une licence : prix et partage venus de l'API, conditions, paiement simulé, éducation. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/sequences/s1/licence",
}));

import { dureeLicence } from "@/lib/licences";
import { PageLicenceClient } from "./PageLicenceClient";

const FICHE = { id: "s1", titre: "Premier hiver à Montréal", archiveur: "la famille Tremblay", duree_s: 100 };

function devis(usage: string, prix: number) {
  const archiveur = Math.floor((prix * 70) / 100);
  return {
    sequence_id: "s1",
    usage,
    territoire: "monde entier",
    debut: "2026-11-18T00:00:00+00:00",
    fin: usage === "education" ? null : usage === "documentaire" ? "2028-11-17T00:00:00+00:00" : "2027-11-18T00:00:00+00:00",
    prix_millimes: prix,
    // Valeurs volontairement différentes d'un calcul 70/30 du navigateur : l'écran doit afficher celles de l'API.
    part_archiveur_millimes: usage === "documentaire" ? 63000 : archiveur,
    part_eterna_millimes: usage === "documentaire" ? 27000 : prix - archiveur,
    comprend: "",
    paiement_simule: usage !== "education",
  };
}

type Envoi = { url: string; corps: unknown };

function fausseApi(options: { sansPrix?: boolean; statutLicence?: number; sansEducation?: boolean } = {}) {
  const envois: Envoi[] = [];
  const fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const u = String(url);
    if (init?.method === "POST") {
      const corps = init.body instanceof FormData ? init.body : init.body ? JSON.parse(String(init.body)) : null;
      envois.push({ url: u, corps });
      if (u.endsWith("/licences/devis")) {
        const { usage } = corps as { usage: string };
        if (options.sansEducation && usage === "education") {
          return Promise.resolve(Response.json({ detail: "Non proposée" }, { status: 409 }));
        }
        if (options.sansPrix && usage !== "education") {
          return Promise.resolve(Response.json({ detail: "Pas de prix" }, { status: 422 }));
        }
        return Promise.resolve(Response.json(devis(usage, { documentaire: 90000, reseaux: 40500, education: 0 }[usage]!)));
      }
      if (u.endsWith("/licences")) {
        if (options.statutLicence) return Promise.resolve(Response.json({ detail: "Accès interdit." }, { status: options.statutLicence }));
        return Promise.resolve(Response.json({ id: "lic-1" }, { status: 201 }));
      }
      if (u.endsWith("/paiement")) return Promise.resolve(Response.json({ licence: {}, facture: {} }));
      if (u.endsWith("/licences/education")) return Promise.resolve(Response.json({ id: "dem-1" }, { status: 201 }));
    }
    return Promise.resolve(Response.json({ ...FICHE, gratuit_education: !options.sansEducation }));
  });
  vi.stubGlobal("fetch", fetch);
  return envois;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("B4 · choisir une licence", () => {
  it("affiche les usages avec les prix de l'API et le partage renvoyé par l'API", async () => {
    fausseApi();
    render(<PageLicenceClient sequenceId="s1" connecte />);
    expect(await screen.findByText("Premier hiver à Montréal, déposé par la famille Tremblay")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Documentaire/ })).toBeChecked();
    expect(screen.getByText("Gratuit")).toBeInTheDocument();
    expect(screen.getByText("40,500 DT")).toBeInTheDocument();
    expect(screen.getByText("dont 63 DT pour la famille Tremblay et 27 DT pour Eterna")).toBeInTheDocument();
    expect(screen.getByText("Pendant 2 ans, dans le monde entier")).toBeInTheDocument();
    expect(screen.getByText("Rien n'est prélevé à cette étape : le paiement se fait à l'étape suivante.")).toBeInTheDocument();
  });

  it("un devis est demandé à chaque changement d'usage", async () => {
    const envois = fausseApi();
    render(<PageLicenceClient sequenceId="s1" connecte />);
    await screen.findByText("Récapitulatif");
    const avant = envois.filter((e) => e.url.endsWith("/licences/devis")).length;
    await userEvent.click(screen.getByRole("radio", { name: /Réseaux sociaux/ }));
    await waitFor(() =>
      expect(envois.filter((e) => e.url.endsWith("/licences/devis")).length).toBe(avant + 1),
    );
    expect(envois.at(-1)?.corps).toEqual({ sequence_id: "s1", usage: "reseaux" });
  });

  it("bouton désactivé tant que la case n'est pas cochée ; puis licence créée et page de paiement (B5)", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageLicenceClient sequenceId="s1" connecte />);
    const bouton = await screen.findByRole("button", { name: "Continuer vers le paiement" });
    expect(bouton).toBeDisabled();
    await u.click(screen.getByLabelText(/J'accepte les/));
    expect(bouton).toBeEnabled();
    await u.click(bouton);
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/paiement/lic-1"));
    expect(envois.find((e) => e.url.endsWith("/licences"))?.corps).toEqual({
      sequence_id: "s1",
      usage: "documentaire",
      conditions_acceptees: true,
    });
    // Le paiement se fait sur B5, pas ici.
    expect(envois.some((e) => e.url.endsWith("/paiement"))).toBe(false);
  });

  it("non connecté : envoyé vers la connexion au moment de continuer", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageLicenceClient sequenceId="s1" connecte={false} />);
    await u.click(await screen.findByLabelText(/J'accepte les/));
    await u.click(screen.getByRole("button", { name: "Continuer vers le paiement" }));
    expect(pousser).toHaveBeenCalledWith("/connexion?suite=%2Fsequences%2Fs1%2Flicence");
    expect(envois.some((e) => e.url.endsWith("/licences"))).toBe(false);
  });

  it("compte non créateur (403) : message clair", async () => {
    fausseApi({ statutLicence: 403 });
    const u = userEvent.setup();
    render(<PageLicenceClient sequenceId="s1" connecte />);
    await u.click(await screen.findByLabelText(/J'accepte les/));
    await u.click(screen.getByRole("button", { name: "Continuer vers le paiement" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Seul un compte créateur peut obtenir une licence.");
  });

  it("éducation : formulaire du justificatif, puis demande envoyée", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageLicenceClient sequenceId="s1" connecte />);
    await u.click(await screen.findByRole("radio", { name: /Éducation et recherche/ }));
    expect(screen.queryByRole("button", { name: "Continuer vers le paiement" })).not.toBeInTheDocument();
    const envoyer = screen.getByRole("button", { name: "Envoyer ma demande" });
    expect(envoyer).toBeDisabled();
    await u.type(screen.getByLabelText("Établissement"), "Université de Tunis");
    // Statut : liste ; « Autre » ouvre un champ libre, dont le texte est envoyé.
    await u.selectOptions(screen.getByLabelText("Votre statut"), "Autre");
    await u.type(screen.getByLabelText("Précisez votre statut"), "Formatrice");
    await u.type(screen.getByLabelText("Cours ou projet"), "Cours d'histoire des médias");
    await u.click(envoyer);
    expect(await screen.findByText("Demande envoyée.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Suivre ma demande" })).toHaveAttribute("href", "/demandes/dem-1");
    const corps = envois.find((e) => e.url.endsWith("/licences/education"))?.corps as FormData;
    expect(corps.get("etablissement")).toBe("Université de Tunis");
    expect(corps.get("sequence_id")).toBe("s1");
    expect(corps.get("statut_personne")).toBe("Formatrice");
  });

  it("aucun prix fixé : seul l'usage éducation reste possible", async () => {
    fausseApi({ sansPrix: true });
    render(<PageLicenceClient sequenceId="s1" connecte />);
    expect(await screen.findByRole("radio", { name: /Éducation et recherche/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Documentaire/ })).toBeDisabled();
  });

  it("l'archiveur a refusé l'éducation gratuite : option désactivée, avec la raison", async () => {
    fausseApi({ sansEducation: true });
    render(<PageLicenceClient sequenceId="s1" connecte />);
    expect(await screen.findByRole("radio", { name: /Documentaire/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Éducation et recherche/ })).toBeDisabled();
    expect(screen.getByText("Non proposée")).toBeInTheDocument();
    expect(
      screen.getByText("L'archiveur ne propose pas de licence éducation gratuite pour cette séquence."),
    ).toBeInTheDocument();
  });

  it("erreur de chargement : message et « Réessayer »", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 404 })));
    render(<PageLicenceClient sequenceId="s1" connecte />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Cette séquence n'est pas disponible.");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("durée lisible", () => {
    expect(dureeLicence("2026-11-18T00:00:00Z", "2028-11-17T00:00:00Z")).toEqual({ ans: 2 });
    expect(dureeLicence("2026-11-18T00:00:00Z", "2027-11-18T00:00:00Z")).toEqual({ ans: 1 });
    expect(dureeLicence("2026-11-18T00:00:00Z", null)).toBeNull();
  });
});
