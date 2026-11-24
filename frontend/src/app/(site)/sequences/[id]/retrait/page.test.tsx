/** B11 · Demande de retrait : demandeur, bouton lié à la case, envoi multipart, état envoyé, erreurs. */

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { messageAvecContact, PageRetraitClient } from "./PageRetraitClient";

function fausseApi(statutEnvoi = 201) {
  const envois: FormData[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        envois.push(init.body as FormData);
        return Promise.resolve(Response.json(statutEnvoi === 201 ? { id: "d1", statut: "a_decider", message: "ok" } : { detail: "Cette séquence est introuvable." }, { status: statutEnvoi }));
      }
      return Promise.resolve(Response.json({ titre: "Premier hiver à Montréal" }));
    }),
  );
  return envois;
}

afterEach(() => vi.unstubAllGlobals());

describe("B11 · demande de retrait", () => {
  it("affiche la vidéo concernée et les trois demandeurs, la personne filmée par défaut", async () => {
    fausseApi();
    render(<PageRetraitClient sequenceId="s1" />);
    expect(await screen.findByDisplayValue("Premier hiver à Montréal")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "La personne filmée" })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Un proche de la personne filmée/ })).toBeInTheDocument();
    expect(screen.getByText("Elle sert seulement à vérifier la demande, puis elle est supprimée.")).toBeInTheDocument();
  });

  it("bouton désactivé tant que la case n'est pas cochée ; envoi multipart puis « Demande envoyée »", async () => {
    const envois = fausseApi();
    const u = userEvent.setup();
    render(<PageRetraitClient sequenceId="s1" />);
    const bouton = await screen.findByRole("button", { name: "Envoyer la demande" });
    await u.click(screen.getByRole("radio", { name: /Un proche/ }));
    await u.type(screen.getByLabelText("Moment où vous apparaissez"), "de 0:15 à 0:23");
    await u.type(screen.getByLabelText("Votre message"), "Ma mère apparaît sans l'avoir accepté.");
    expect(bouton).toBeDisabled();
    await u.click(screen.getByLabelText("Je certifie que ces informations sont exactes"));
    expect(bouton).toBeEnabled();
    await u.upload(screen.getByLabelText("Votre pièce d'identité"), new File(["%PDF"], "cni.pdf", { type: "application/pdf" }));
    await u.click(bouton);

    expect(await screen.findByRole("heading", { name: "Demande envoyée" })).toBeInTheDocument();
    expect(screen.getByText("Séquence bloquée dès maintenant")).toBeInTheDocument();
    expect(screen.getByText(/Aucun e-mail automatique n'est envoyé/)).toBeInTheDocument();
    const corps = envois[0]!;
    expect(corps.get("qui")).toBe("proche");
    expect(corps.get("certifie")).toBe("true");
    expect(corps.get("moment")).toBe("de 0:15 à 0:23");
    expect((corps.get("piece_identite") as File).name).toBe("cni.pdf");
  });

  it("séquence introuvable : message clair", async () => {
    fausseApi(404);
    const u = userEvent.setup();
    render(<PageRetraitClient sequenceId="s1" />);
    await u.type(await screen.findByLabelText("Votre message"), "Retirez-moi.");
    await u.click(screen.getByLabelText("Je certifie que ces informations sont exactes"));
    await u.click(screen.getByRole("button", { name: "Envoyer la demande" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Cette vidéo est introuvable."));
  });

  it("le contact facultatif est joint au message", () => {
    expect(messageAvecContact(" Retirez-moi. ", "")).toBe("Retirez-moi.");
    expect(messageAvecContact("Retirez-moi.", "nadia@exemple.org")).toBe("Retirez-moi.\n\nPour me répondre : nadia@exemple.org");
  });
});
