import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const entetes = vi.hoisted(() => ({ chemin: "/archiveur/archives?page=2", cookie: "session=abc" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ toString: () => entetes.cookie }),
  headers: async () => new Headers({ "x-eterna-chemin": entetes.chemin }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECTION:${url}`);
  },
}));

const { exigerRole } = await import("@/lib/session");

function compte(role: string) {
  return new Response(JSON.stringify({ id: "1", nom: "A", courriel: "a@exemple.com", role }), { status: 200 });
}

describe("exigerRole", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    entetes.cookie = "session=abc";
  });

  it("laisse passer le bon rôle en transmettant le cookie à /comptes/moi", async () => {
    const faux = vi.fn().mockResolvedValue(compte("archiveur"));
    vi.stubGlobal("fetch", faux);
    await expect(exigerRole("archiveur", "/archiveur")).resolves.toMatchObject({ role: "archiveur" });
    expect(faux).toHaveBeenCalledWith(
      "http://localhost:8000/comptes/moi",
      expect.objectContaining({ headers: expect.objectContaining({ cookie: "session=abc" }) }),
    );
  });

  it("redirige un autre rôle vers /connexion?suite=<page demandée>", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(compte("createur")));
    await expect(exigerRole("archiveur", "/archiveur")).rejects.toThrow(
      "REDIRECTION:/connexion?suite=%2Farchiveur%2Farchives%3Fpage%3D2",
    );
  });

  it("redirige une personne non connectée", async () => {
    entetes.cookie = "";
    await expect(exigerRole("admin", "/admin")).rejects.toThrow(/REDIRECTION:\/connexion\?suite=/);
  });

  it("redirige si l'API ne répond pas", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
    await expect(exigerRole("admin", "/admin")).rejects.toThrow(/REDIRECTION/);
  });
});
