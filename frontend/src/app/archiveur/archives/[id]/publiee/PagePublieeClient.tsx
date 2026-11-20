"use client";

import { Check, Download, Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { classesBouton, LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { api, BASE_API, ErreurApi } from "@/lib/api";
import {
  dateSignature,
  detailBloquee,
  phraseBloquees,
  titreSequences,
  urlVoirSurLeSite,
  type Attestation,
} from "@/lib/attestation";

type Etat =
  | { etat: "chargement" }
  | { etat: "pret"; attestation: Attestation }
  | { etat: "pas_signee"; message: string }
  | { etat: "erreur"; message: string };

/** C11 · Archive publiée : ce qui est en ligne, la preuve de la signature, ce qui reste bloqué. */
export function PagePublieeClient({ archiveId }: { archiveId: string }) {
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    api
      .lire<Attestation>(`/archives/${archiveId}/attestation`)
      .then((attestation) => !annule && setEtat({ etat: "pret", attestation }))
      .catch((e: unknown) => {
        if (annule) return;
        // Une archive pas encore signée n'est pas une panne : on explique et on renvoie à la signature.
        if (e instanceof ErreurApi && e.statut === 404 && e.message.includes("pas encore été signée")) {
          setEtat({ etat: "pas_signee", message: e.message });
        } else {
          setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
        }
      });
    return () => {
      annule = true;
    };
  }, [archiveId, essai]);

  if (etat.etat === "chargement") return <Squelette />;
  if (etat.etat === "erreur") {
    return (
      <EtatEcran
        etat="erreur"
        message={etat.message}
        reessayer={() => setEssai((n) => n + 1)}
        className="mx-auto max-w-[640px]"
      />
    );
  }
  if (etat.etat === "pas_signee") {
    return (
      <div className="mx-auto max-w-[640px]">
        <EtatEcran
          etat="vide"
          message={`${etat.message} Elle n'est visible sur Eterna qu'après votre signature.`}
          action={
            <LienBouton href={`/archiveur/archives/${archiveId}/verifier/signer`} variante="secondaire" taille="petit">
              Aller à la signature
            </LienBouton>
          }
        />
      </div>
    );
  }

  const a = etat.attestation;
  const bloquees = a.sequences_bloquees;
  const aucune = a.sequences_publiees === 0;

  return (
    <div className="mx-auto max-w-[640px] pt-6 lg:mx-0 lg:ml-1 lg:pt-14">
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-full bg-surface text-succes"
      >
        <Check className="size-6" strokeWidth={1.75} />
      </span>

      <h1 className="mt-8 text-h1 font-semibold">{titreSequences(a.sequences_publiees)}</h1>
      <p className="mt-4 text-corps-large text-secondaire">
        {aucune
          ? `« ${a.archive.titre} » n'a aucune séquence en ligne pour l'instant.`
          : `« ${a.archive.titre} » est maintenant visible sur Eterna.`}
      </p>

      <section aria-label="Attestation de signature" className="mt-8 rounded-xl border border-bordure bg-surface px-6 py-4">
        <dl className="flex flex-col">
          <Ligne terme="Signée par" valeur={a.nom_complet} />
          <Ligne terme="Le" valeur={dateSignature(a.signe_le)} />
          <Ligne
            terme="Attestation signée"
            valeur={
              <a
                href={`${BASE_API}/archives/${archiveId}/attestation.pdf`}
                download
                className={classesBouton("primaire", "petit")}
              >
                <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
                Télécharger (PDF)
              </a>
            }
          />
          <div className="flex flex-col gap-1 py-3">
            <dt className="text-corps text-secondaire">Empreinte de l&apos;attestation</dt>
            <dd className="font-narrow text-timecode break-all text-encre" data-testid="empreinte">
              {a.empreinte_sha256}
            </dd>
          </div>
        </dl>
        {!a.intacte && (
          <p role="alert" className="border-t border-bordure pt-3 text-petit text-erreur">
            L&apos;empreinte ne correspond plus à ce qui a été signé. Contactez l&apos;équipe Eterna : l&apos;attestation
            ne doit pas être utilisée telle quelle.
          </p>
        )}
      </section>

      {bloquees.length > 0 && (
        <section aria-label="Séquences bloquées" className="mt-4 rounded-lg bg-surface px-5 py-3">
          <div className="flex items-center justify-between gap-6">
            <p className="flex min-w-0 items-center gap-3 text-petit text-encre">
              <Lock aria-hidden="true" className="size-4 shrink-0 text-secondaire" strokeWidth={1.75} />
              <span>{phraseBloquees(bloquees)}</span>
            </p>
            <Link
              href={`/archiveur/archives/${archiveId}/verifier/droits`}
              className="shrink-0 text-petit font-medium text-encre underline underline-offset-2 hover:no-underline"
            >
              Ajouter l&apos;accord
            </Link>
          </div>
          <ul className="mt-2 flex flex-col gap-1 pl-7 text-petit text-secondaire">
            {bloquees.map((b) => (
              <li key={b.id}>{detailBloquee(b)}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        {!aucune && <LienBouton href={urlVoirSurLeSite(a.archive)}>Voir sur le site</LienBouton>}
        <LienBouton href="/archiveur" variante="secondaire">
          Retour au tableau de bord
        </LienBouton>
      </div>
    </div>
  );
}

function Ligne({ terme, valeur }: { terme: string; valeur: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-corps text-secondaire">{terme}</dt>
      <dd className="text-right text-corps font-medium text-encre">{valeur}</dd>
    </div>
  );
}

function Squelette() {
  return (
    <div role="status" aria-label="Chargement de l'archive publiée" className="mx-auto max-w-[640px] pt-6 lg:mx-0 lg:ml-1 lg:pt-14">
      <div className="size-14 rounded-full bg-surface" />
      <div className="mt-8 h-10 w-2/3 rounded bg-surface" />
      <div className="mt-4 h-6 w-3/4 rounded bg-surface" />
      <div className="mt-8 h-40 rounded-xl bg-surface" />
      <div className="mt-4 h-12 rounded-lg bg-surface" />
      <div className="mt-8 flex gap-3">
        <div className="h-12 w-40 rounded-full bg-surface" />
        <div className="h-12 w-56 rounded-full bg-surface" />
      </div>
    </div>
  );
}
