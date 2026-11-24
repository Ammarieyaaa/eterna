/** C10 · Signer et publier : bouton, mode démo, étapes à confirmer, 409, succès. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pousser = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pousser, replace: vi.fn() }),
  usePathname: () => "/archiveur/archives/a1/verifier/signer",
}));

import { recapitulatif, telephoneMasque, texteEngagement, type SequenceAVerifier } from "@/lib/verification";
import { PageSignerClient } from "./PageSignerClient";

const ARCHIVE = { id: "a1", titre: "Médina de Tunis, 1990", options_ia: { titres: true, prix: true, sous_titres: true } };
const MOI = { nom: "Amel Haddad", organisation: "Fonds Mémoire du Sud", telephone: "+216 71 000 482" };
const VERIF = {
  archive_id: "a1",
  statut_archive: "a_verifier",
  signature_possible: false,
  etapes: [
    { etape: "sequences", libelle: "Séquences", requise: true, validee: false, detail: null },
    { etape: "transcription", libelle: "Transcription", requise: true, validee: false, detail: null },
    {
      etape: "sous_titres",
      libelle: "Sous-titres",
      requise: false,
      validee: false,
      detail: "Aucun sous-titre produit pour l'instant : rien à relire.",
    },
    { etape: "droits", libelle: "Droits et accords", requise: true, validee: false, detail: null },
  ],
};
const SEQUENCES: SequenceAVerifier[] = [
  { id: "s1", numero: 1, titre: null, prix_documentaire_millimes: 60000, statut: "brouillon", validations: [], accords: [] },
  { id: "s2", numero: 2, titre: null, prix_documentaire_millimes: 120000, statut: "brouillon", validations: [], accords: [] },
  {
    id: "s3",
    numero: 3,
    titre: null,
    prix_documentaire_millimes: 80000,
    statut: "brouillon",
    validations: [],
    accords: [{ id: "x", description: null, statut: "manquant" }],
  },
];

type Reponse = { statut: number; corps: unknown };

/** Fausse API : routes GET fixes, routes POST configurables ; garde les corps envoyés. */
function fausseApi(post: Record<string, Reponse> = {}, verif = VERIF) {
  const envois: Array<{ url: string; corps: unknown }> = [];
  const fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const u = String(url);
    if (init?.method === "POST") {
      envois.push({ url: u, corps: init.body ? JSON.parse(String(init.body)) : null });
      const cle = Object.keys(post).find((k) => u.endsWith(k));
      const r = cle ? post[cle] : { statut: 200, corps: {} };
      return Promise.resolve(new Response(JSON.stringify(r.corps), { status: r.statut, headers: { "Content-Type": "application/json" } }));
    }
    const corps = u.endsWith("/verification")
      ? verif
      : u.endsWith("/sequences")
        ? SEQUENCES
        : u.endsWith("/comptes/moi")
          ? MOI
          : ARCHIVE;
    return Promise.resolve(Response.json(corps));
  });
  vi.stubGlobal("fetch", fetch);
  return envois;
}

const CODE_DEMO = { "/signature/code": { statut: 201, corps: { expire_dans_s: 600, mode_demo: true, code: "123456" } } };

async function toutRemplir() {
  const u = userEvent.setup();
  render(<PageSignerClient archiveId="a1" />);
  await screen.findByRole("heading", { name: "Signez et publiez" });
  await u.click(screen.getByLabelText("J'ai vérifié le découpage en séquences"));
  await u.click(screen.getByLabelText("J'ai relu la transcription"));
  await u.click(screen.getByLabelText("J'ai vérifié les droits et accords"));
  await u.click(screen.getByLabelText("Je certifie l'exactitude de ces informations"));
  await u.click(screen.getByRole("button", { name: "Recevoir le code" }));
  await screen.findByText(/Mode démo : code simulé, aucun e-mail envoyé/);
  return u;
}

beforeEach(() => pousser.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("C10 · signer et publier", () => {
  it("récapitulatif : séquences publiées, bloquées (accord manquant), prix et usages", async () => {
    fausseApi();
    render(<PageSignerClient archiveId="a1" />);
    expect(await screen.findByText("Vérification de « Médina de Tunis, 1990 »")).toBeInTheDocument();
    expect(screen.getByText("Séquences publiées").nextSibling).toHaveTextContent("2");
    expect(screen.getByText("1, accord manquant")).toBeInTheDocument();
    expect(screen.getByText("fixés par vous, de 60 DT à 120 DT")).toBeInTheDocument();
    expect(screen.getByText(/Je, Amel Haddad, au nom de « Fonds Mémoire du Sud », certifie avoir relu/)).toBeInTheDocument();
    expect(screen.getByLabelText("Code reçu par e-mail")).toBeInTheDocument();
  });

  it("une case par étape non encore validée ; les sous-titres non requis n'en ont pas", async () => {
    fausseApi();
    render(<PageSignerClient archiveId="a1" />);
    await screen.findByRole("heading", { name: "Signez et publiez" });
    expect(screen.getByLabelText("J'ai vérifié le découpage en séquences")).not.toBeChecked();
    expect(screen.getByLabelText("J'ai relu la transcription")).toBeInTheDocument();
    expect(screen.getByLabelText("J'ai vérifié les droits et accords")).toBeInTheDocument();
    expect(screen.queryByLabelText("J'ai relu les sous-titres")).not.toBeInTheDocument();
  });

  it("bouton désactivé tant que la case, le nom et les 6 chiffres manquent", async () => {
    fausseApi(CODE_DEMO);
    const u = userEvent.setup();
    render(<PageSignerClient archiveId="a1" />);
    await screen.findByRole("heading", { name: "Signez et publiez" });
    const bouton = screen.getByRole("button", { name: "Signer et publier" });
    for (const libelle of [
      "J'ai vérifié le découpage en séquences",
      "J'ai relu la transcription",
      "J'ai vérifié les droits et accords",
    ]) {
      await u.click(screen.getByLabelText(libelle));
    }
    expect(bouton).toBeDisabled(); // ni certification ni code
    await u.click(screen.getByLabelText("Je certifie l'exactitude de ces informations"));
    expect(bouton).toBeDisabled(); // pas de code
    await u.type(screen.getByLabelText(/Code reçu par e-mail/), "12345");
    expect(bouton).toBeDisabled(); // 5 chiffres
    await u.type(screen.getByLabelText(/Code reçu par e-mail/), "6");
    expect(bouton).toBeEnabled();
    await u.clear(screen.getByLabelText("Votre nom complet"));
    expect(bouton).toBeDisabled(); // nom vide
  });

  it("mode démo : bandeau, code affiché et rempli", async () => {
    fausseApi(CODE_DEMO);
    await toutRemplir();
    expect(screen.getByText("123456")).toBeInTheDocument();
    expect(screen.getByLabelText(/Code reçu par e-mail/)).toHaveValue("123456");
    expect(screen.getByRole("button", { name: "Renvoyer le code" })).toBeInTheDocument();
  });

  it("succès : valide les étapes cochées, signe, puis ouvre « Archive publiée » (C11)", async () => {
    const envois = fausseApi({ ...CODE_DEMO, "/signature": { statut: 201, corps: { attestation_id: "att" } } });
    const u = await toutRemplir();
    await u.click(screen.getByRole("button", { name: "Signer et publier" }));
    await waitFor(() => expect(pousser).toHaveBeenCalledWith("/archiveur/archives/a1/publiee"));
    expect(envois.find((e) => e.url.endsWith("/verification"))?.corps).toEqual({
      etapes: ["sequences", "transcription", "droits"],
    });
    expect(envois.find((e) => e.url.endsWith("/signature"))?.corps).toEqual({
      certifie: true,
      nom_complet: "Amel Haddad",
      code: "123456",
    });
  });

  it("409 : indique l'étape non validée", async () => {
    fausseApi({
      ...CODE_DEMO,
      "/signature": {
        statut: 409,
        corps: {
          detail: {
            message: "Toutes les étapes doivent être validées avant de signer.",
            etapes_manquantes: ["droits"],
          },
        },
      },
    });
    const u = await toutRemplir();
    await u.click(screen.getByRole("button", { name: "Signer et publier" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("À valider : Droits et accords.");
    expect(pousser).not.toHaveBeenCalled();
  });

  it("aucune séquence : signature impossible, avec la raison", async () => {
    fausseApi(CODE_DEMO);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        const u = String(url);
        if (init?.method === "POST") return Promise.resolve(Response.json({ expire_dans_s: 600, mode_demo: true, code: "123456" }));
        if (u.endsWith("/sequences")) return Promise.resolve(Response.json([]));
        if (u.endsWith("/verification")) return Promise.resolve(Response.json({ ...VERIF, etapes: [] }));
        if (u.endsWith("/comptes/moi")) return Promise.resolve(Response.json(MOI));
        return Promise.resolve(Response.json(ARCHIVE));
      }),
    );
    const u = userEvent.setup();
    render(<PageSignerClient archiveId="a1" />);
    await screen.findByRole("heading", { name: "Signez et publiez" });
    await u.click(screen.getByLabelText("Je certifie l'exactitude de ces informations"));
    await u.click(screen.getByRole("button", { name: "Recevoir le code" }));
    await screen.findByText(/Mode démo/);
    expect(screen.getByText(/Aucune séquence à publier/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Signer et publier" })).toBeDisabled();
  });

  it("archive déjà publiée : rien à signer", async () => {
    fausseApi({}, { ...VERIF, statut_archive: "publiee" });
    render(<PageSignerClient archiveId="a1" />);
    expect(await screen.findByText("Cette archive est déjà signée et publiée.")).toBeInTheDocument();
  });

  it("erreur de chargement : « Réessayer »", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 500 })));
    render(<PageSignerClient archiveId="a1" />);
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});

describe("C10 · outils", () => {
  it("récapitulatif sans prix : usage éducatif seulement", () => {
    expect(recapitulatif([{ ...SEQUENCES[0], prix_documentaire_millimes: null }])).toEqual({
      publiees: 1,
      bloquees: 0,
      prixMin: null,
      prixMax: null,
      usagesPayants: false,
    });
  });

  it("téléphone masqué", () => {
    expect(telephoneMasque("+216 71 000 482")).toBe("+216 •• ••• 482");
    expect(telephoneMasque(null)).toBeNull();
  });

  // Mêmes textes que backend/tests/test_signature.py (test_texte_engagement) : l'aperçu
  // de l'interface doit être exactement ce que l'API écrira dans l'attestation.
  it("texte d'engagement comme l'API : une séquence, sans organisation", () => {
    expect(
      texteEngagement({ nom: "Amel Haddad", organisation: null, nombre: 1, titres: false, sousTitres: false, prix: false }),
    ).toBe(
      "« Je, Amel Haddad, certifie avoir relu la transcription de cette séquence, détenir les droits de cette archive, " +
        "disposer de l'accord des personnes filmées. J'assume la responsabilité de ces informations. »",
    );
  });

  it("texte d'engagement comme l'API : plusieurs séquences, organisation, tout relu, prix", () => {
    expect(
      texteEngagement({
        nom: "Amel Haddad",
        organisation: "Fonds Mémoire du Sud",
        nombre: 10,
        titres: true,
        sousTitres: true,
        prix: true,
      }),
    ).toBe(
      "« Je, Amel Haddad, au nom de « Fonds Mémoire du Sud », certifie avoir relu les titres, les descriptions, " +
        "la transcription et les sous-titres de ces 10 séquences, détenir les droits de cette archive, disposer de " +
        "l'accord des personnes filmées et fixer moi-même ces prix. J'assume la responsabilité de ces informations. »",
    );
  });

  it("texte d'engagement comme l'API : aucune séquence publiée", () => {
    expect(
      texteEngagement({ nom: "Amel Haddad", organisation: null, nombre: 0, titres: false, sousTitres: false, prix: false }),
    ).toContain("avoir relu la transcription de cette archive,");
  });
});
