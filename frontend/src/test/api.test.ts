import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ErreurApi } from "@/lib/api";

function reponse(statut: number, corps?: unknown) {
  return new Response(corps === undefined ? null : JSON.stringify(corps), { status: statut });
}

describe("api", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("appelle /api avec le cookie de session et renvoie le JSON", async () => {
    const faux = vi.fn().mockResolvedValue(reponse(200, { id: "1" }));
    vi.stubGlobal("fetch", faux);
    await expect(api.lire("/comptes/moi")).resolves.toEqual({ id: "1" });
    expect(faux).toHaveBeenCalledWith("/api/comptes/moi", expect.objectContaining({ credentials: "include", method: "GET" }));
  });

  it("envoie le corps en JSON", async () => {
    const faux = vi.fn().mockResolvedValue(reponse(204));
    vi.stubGlobal("fetch", faux);
    await api.creer("/licences", { sequence: "a" });
    const [, options] = faux.mock.calls[0]!;
    expect(options.body).toBe('{"sequence":"a"}');
    expect(options.headers["Content-Type"]).toBe("application/json");
  });

  it.each([
    [401, "non_connecte"],
    [403, "interdit"],
    [404, "introuvable"],
    [422, "invalide"],
    [500, "serveur"],
  ] as const)("transforme un statut %i en ErreurApi « %s »", async (statut, code) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reponse(statut, {})));
    const erreur = await api.lire("/x").catch((e: unknown) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur).toMatchObject({ code, statut });
  });

  it("garde le message « detail » de l'API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reponse(409, { detail: "Séquence déjà publiée." })));
    await expect(api.creer("/x")).rejects.toThrow("Séquence déjà publiée.");
  });

  it("signale une erreur réseau en français", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api.lire("/x")).rejects.toMatchObject({ code: "reseau", message: expect.stringContaining("Impossible de joindre") });
  });
});
