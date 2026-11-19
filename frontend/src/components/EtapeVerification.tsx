"use client";

import { useCallback, useEffect, useState } from "react";
import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { FilVerification } from "@/components/FilVerification";
import { api } from "@/lib/api";
import {
  etapePrecedente,
  urlEtape,
  type EtatVerification,
  type SequenceAVerifier,
} from "@/lib/verification";
import { MentionIA } from "@/components/MentionIA";

export type ArchiveVerifiee = { id: string; titre: string; options_ia: Record<string, unknown> };

export type DonneesVerification = {
  archive: ArchiveVerifiee;
  verification: EtatVerification;
  sequences: SequenceAVerifier[];
};

type Etat = { etat: "chargement" } | { etat: "pret"; donnees: DonneesVerification } | { etat: "erreur"; message: string };

/** Archive, fil d'étapes et séquences d'une vérification (C5 à C10), avec rechargement. */
export function useVerification(archiveId: string) {
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    Promise.all([
      api.lire<ArchiveVerifiee>(`/archives/${archiveId}`),
      api.lire<EtatVerification>(`/archives/${archiveId}/verification`),
      api.lire<SequenceAVerifier[]>(`/archives/${archiveId}/sequences`),
    ])
      .then(([archive, verification, sequences]) => {
        if (!annule) setEtat({ etat: "pret", donnees: { archive, verification, sequences } });
      })
      .catch((e: unknown) => {
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [archiveId, essai]);

  const recharger = useCallback(() => setEssai((n) => n + 1), []);
  return { etat, recharger };
}

type Props = {
  etape: string;
  titre: string;
  intro: string;
  /** Mention de transparence (lib/transparence.ts), sous l'intro. */
  mention?: string;
  donnees: DonneesVerification;
  /** Contenu propre à l'écran. */
  children: React.ReactNode;
  /** Pied de page : résumé et bouton principal (« Valider et continuer »). */
  pied: React.ReactNode;
};

/** Cadre commun des écrans de vérification : fil d'étapes, titre, contenu, « Étape précédente » et action. */
export function CadreEtape({ etape, titre, intro, mention, donnees, children, pied }: Props) {
  const precedente = etapePrecedente(donnees.verification.etapes, etape);
  return (
    <div className="mx-auto max-w-[1100px]">
      <FilVerification titreArchive={donnees.archive.titre} etapes={donnees.verification.etapes} actuelle={etape} />
      <h1 className="mt-10 text-h1 font-semibold">{titre}</h1>
      <p className="mt-2 text-corps-large text-secondaire">{intro}</p>
      {mention && <MentionIA className="mt-3">{mention}</MentionIA>}
      <div className="mt-8">{children}</div>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-bordure pt-6">
        {precedente ? (
          <LienBouton href={urlEtape(donnees.archive.id, precedente)} variante="secondaire">
            Étape précédente
          </LienBouton>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-4">{pied}</div>
      </div>
    </div>
  );
}

/** Chargement, erreur ou archive qui n'est plus à vérifier : affichés de la même façon partout. */
export function EtatVerificationEcran({
  etat,
  recharger,
}: {
  etat: Exclude<Etat, { etat: "pret" }>;
  recharger: () => void;
}) {
  if (etat.etat === "chargement") {
    return (
      <div role="status" aria-label="Chargement de la vérification" className="mx-auto max-w-[1100px]">
        <div className="h-4 w-1/3 rounded bg-surface" />
        <div className="mt-6 h-6 w-2/3 rounded bg-surface" />
        <div className="mt-10 h-10 w-1/2 rounded bg-surface" />
        <div className="mt-8 h-64 rounded-xl bg-surface" />
      </div>
    );
  }
  return <EtatEcran etat="erreur" message={etat.message} reessayer={recharger} className="mx-auto max-w-[1100px]" />;
}

/** L'archive n'est plus modifiable (déjà publiée ou encore en préparation). */
export function ArchiveNonModifiable({ statut }: { statut: string }) {
  return (
    <div className="mx-auto max-w-[1100px]">
      <EtatEcran
        etat="vide"
        message={
          statut === "publiee"
            ? "Cette archive est déjà signée et publiée : elle ne se modifie plus."
            : "Cette archive n'est pas encore prête à vérifier : sa préparation par l'IA doit d'abord se terminer."
        }
        action={
          <LienBouton href="/archiveur/archives" variante="secondaire" taille="petit">
            Retour à mes archives
          </LienBouton>
        }
      />
    </div>
  );
}
