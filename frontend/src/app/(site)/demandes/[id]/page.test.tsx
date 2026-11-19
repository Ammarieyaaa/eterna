/** B9 · Demande éducation envoyée : suivi 3 étapes, récapitulatif, statuts, actions. */

import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageDemandeClient } from "./PageDemandeClient";

const DEMANDE_EN_ATTENTE = {
  id: "dem-1",
  sequence_id: "s1",
  etablissement: "Université de Tunis",
  statut_personne: "Enseignante",
  projet: "Cours d'histoire des médias",
  decision: "en_attente",
  cree_le: "2026-11-17T23:05:00+00:00",
  sequence_titre: "Premier hiver à Montréal",
  nom_justificatif: "attestation_enseignante.pdf",
};

const DEMANDE_ACCEPTEE = {
  ...DEMANDE_EN_ATTENTE,
  decision: "acceptee",
  licence_id: "lic-edu-1",
};

const DEMANDE_REFUSEE = {
  ...DEMANDE_EN_ATTENTE,
  decision: "refusee",
  motif_refus: "Le justificatif fourni n'est pas une attestation de l'année scolaire en cours.",
};

function repondre(corps: unknown, statut = 200) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(corps, { status: statut })));
}

afterEach(() => vi.unstubAllGlobals());

describe("B9 · Demande éducation envoyée", () => {
  it("affiche l'état en attente fidèle à la maquette B9", async () => {
    repondre(DEMANDE_EN_ATTENTE);
    render(<PageDemandeClient demandeId="dem-1" />);

    // Titre et explication
    expect(await screen.findByRole("heading", { name: "Demande envoyée" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Nous vérifions votre justificatif. La réponse arrive ici et dans Mon espace, en général sous 48 heures (mode démo : aucun e-mail n'est envoyé).",
      ),
    ).toBeInTheDocument();

    // Suivi 3 étapes
    expect(screen.getAllByText("Demande envoyée")).toHaveLength(2);
    expect(screen.getByText("Le 17 novembre 2026 à 23 h 05")).toBeInTheDocument();
    expect(screen.getByText("Vérification du justificatif")).toBeInTheDocument();
    expect(screen.getByText("En cours")).toBeInTheDocument();
    expect(screen.getByText("Réponse par e-mail")).toBeInTheDocument();
    expect(screen.getByText("À venir")).toBeInTheDocument();

    // Récapitulatif
    expect(screen.getByText("Premier hiver à Montréal")).toBeInTheDocument();
    expect(screen.getByText("Éducation et recherche")).toBeInTheDocument();
    expect(screen.getByText("attestation_enseignante.pdf")).toBeInTheDocument();
    expect(screen.getByText("En attente de réponse")).toBeInTheDocument();

    // Boutons de navigation
    expect(screen.getByRole("link", { name: "Voir mes demandes" })).toHaveAttribute(
      "href",
      "/mon-espace?onglet=demandes",
    );
    expect(screen.getByRole("link", { name: "Retour à la recherche" })).toHaveAttribute(
      "href",
      "/recherche",
    );

    // Pas de bouton de téléchargement tant que c'est en attente
    expect(screen.queryByRole("link", { name: "Télécharger la vidéo" })).not.toBeInTheDocument();
  });

  it("affiche l'état accepté avec bouton Télécharger la vidéo", async () => {
    repondre(DEMANDE_ACCEPTEE);
    render(<PageDemandeClient demandeId="dem-1" />);

    expect(await screen.findByRole("heading", { name: "Demande acceptée" })).toBeInTheDocument();
    expect(screen.getByText("Validé")).toBeInTheDocument();
    expect(screen.getByText(/Affichée ici et dans Mon espace/)).toBeInTheDocument();
    expect(screen.getByText("Acceptée")).toBeInTheDocument();

    const lienTelecharger = screen.getByRole("link", { name: "Télécharger la vidéo" });
    expect(lienTelecharger).toBeInTheDocument();
    // Vers B7, avec la licence éducation créée à l'acceptation.
    expect(lienTelecharger).toHaveAttribute("href", "/licences/lic-edu-1/telechargement");
  });

  it("affiche l'état refusé avec le motif du refus", async () => {
    repondre(DEMANDE_REFUSEE);
    render(<PageDemandeClient demandeId="dem-1" />);

    expect(await screen.findByRole("heading", { name: "Demande refusée" })).toBeInTheDocument();
    expect(screen.getByText("Non validé")).toBeInTheDocument();
    expect(screen.getByText("Refusée")).toBeInTheDocument();
    expect(screen.getByText(/Motif du refus/)).toBeInTheDocument();
    expect(
      screen.getByText("Le justificatif fourni n'est pas une attestation de l'année scolaire en cours."),
    ).toBeInTheDocument();
  });

  it("affiche l'état erreur et permet de réessayer", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Accès interdit." }), { status: 403 }))
      .mockResolvedValueOnce(Response.json(DEMANDE_EN_ATTENTE, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PageDemandeClient demandeId="dem-1" />);

    expect(
      await screen.findByText("Cette demande est introuvable ou vous n'avez pas accès à son suivi."),
    ).toBeInTheDocument();

    const boutonReessayer = screen.getByRole("button", { name: "Réessayer" });
    const user = userEvent.setup();
    await user.click(boutonReessayer);

    expect(await screen.findByRole("heading", { name: "Demande envoyée" })).toBeInTheDocument();
  });

  it("rafraîchit le statut lorsque la page redevient visible", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(DEMANDE_EN_ATTENTE, { status: 200 }))
      .mockResolvedValueOnce(Response.json(DEMANDE_ACCEPTEE, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<PageDemandeClient demandeId="dem-1" />);
    expect(await screen.findByRole("heading", { name: "Demande envoyée" })).toBeInTheDocument();

    // Simuler le retour sur la page (visibilitychange)
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    fireEvent(document, new Event("visibilitychange"));

    expect(await screen.findByRole("heading", { name: "Demande acceptée" })).toBeInTheDocument();
  });
});
