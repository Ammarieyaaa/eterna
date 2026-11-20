"use client";

import { Check, Download, FileCheck, FileText } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { classesBouton, LienBouton } from "@/components/Bouton";
import { CadrePellicule } from "@/components/EnTeteParcours";
import { EtatEcran } from "@/components/EtatEcran";
import { api, BASE_API, ErreurApi } from "@/lib/api";
import { dateLongue, USAGE_PHRASE, type Licence } from "@/lib/licences";

type Etat =
  | { etat: "chargement" }
  | { etat: "pret"; licence: Licence }
  | { etat: "erreur"; message: string };

/** B6 · Confirmation : ce qu'on peut faire de la séquence, attestation et facture en PDF. */
export function PageConfirmationClient({
  licenceId,
  courriel,
}: {
  licenceId: string;
  courriel?: string;
}) {
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    api
      .lire<Licence>(`/licences/${licenceId}`)
      .then((licence) => !annule && setEtat({ etat: "pret", licence }))
      .catch((e: unknown) => {
        if (annule) return;
        const message =
          e instanceof ErreurApi &&
          (e.code === "introuvable" || e.code === "interdit")
            ? "Cette licence est introuvable dans votre compte."
            : e instanceof Error
              ? e.message
              : "Le chargement a échoué.";
        setEtat({ etat: "erreur", message });
      });
    return () => {
      annule = true;
    };
  }, [licenceId, essai]);

  return (
    <div className="mx-auto max-w-[640px] px-6 pt-24 pb-28">
      {etat.etat === "chargement" && <Squelette />}
      {etat.etat === "erreur" && (
        <EtatEcran
          etat="erreur"
          message={etat.message}
          reessayer={() => setEssai((n) => n + 1)}
        />
      )}
      {etat.etat === "pret" && (
        <Contenu licence={etat.licence} courriel={courriel} />
      )}
    </div>
  );
}

function Contenu({
  licence,
  courriel,
}: {
  licence: Licence;
  courriel?: string;
}) {
  if (licence.statut !== "active") {
    return (
      <EtatEcran
        etat="vide"
        message={
          licence.usage === "education"
            ? "Votre demande de licence éducation est en cours de vérification par l'équipe Eterna."
            : "Cette licence n'est pas encore active : le paiement n'a pas été confirmé."
        }
        action={
          <Link href="/recherche" className="text-petit text-encre underline">
            Retour à la recherche
          </Link>
        }
      />
    );
  }

  const titre = licence.sequence_titre ?? "cette séquence";
  const usage = USAGE_PHRASE[licence.usage] ?? "";
  return (
    <div className="rounded-2xl border border-bordure bg-surface p-8 sm:p-10">
      {/* La séquence obtenue, dans sa pellicule, avec la coche de la licence posée dessus. */}
      <div className="relative w-full max-w-[300px]">
        <CadrePellicule vignette={licence.vignette} />
        <span
          aria-hidden="true"
          className="absolute -right-4 -bottom-4 inline-flex size-14 items-center justify-center rounded-full border-4 border-surface bg-succes text-inverse"
        >
          <Check className="size-6" strokeWidth={2.25} />
        </span>
      </div>
      <h1 className="mt-6 text-h1 font-semibold">Licence obtenue</h1>
      <p className="mt-4 text-corps-large text-secondaire">
        Vous pouvez utiliser « {titre} » {usage}
        {licence.fin ? ` jusqu'au ${dateLongue(licence.fin)}` : ""}.
      </p>

      <div className="mt-6">
        <LienBouton href={`/licences/${licence.id}/telechargement`}>
          <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Télécharger la vidéo
        </LienBouton>
      </div>

      <ul className="mt-5 flex flex-col gap-1 rounded-xl border border-bordure bg-fond px-6 py-3">
        <Document
          icone={
            <FileCheck
              aria-hidden="true"
              className="size-5 text-secondaire"
              strokeWidth={1.75}
            />
          }
          libelle={`Attestation de licence n° ${licence.numero} (PDF)`}
          href={`${BASE_API}/licences/${licence.id}/attestation.pdf`}
        />
        {licence.facture_numero && (
          <Document
            icone={
              <FileText
                aria-hidden="true"
                className="size-5 text-secondaire"
                strokeWidth={1.75}
              />
            }
            libelle={`Facture n° ${licence.facture_numero} (PDF)`}
            href={`${BASE_API}/licences/${licence.id}/facture.pdf`}
          />
        )}
      </ul>

      <p className="mt-5 text-petit text-secondaire">
        Mode démo : aucun e-mail n&apos;est envoyé
        {courriel ? ` à ${courriel}` : ""}. Téléchargez votre attestation
        ci-dessus.
      </p>

      <div className="mt-6 flex flex-wrap gap-6">
        <Link
          href="/mon-espace"
          className="text-petit text-encre underline hover:no-underline"
        >
          Voir mes licences
        </Link>
        <Link
          href="/recherche"
          className="text-petit text-secondaire underline hover:text-encre"
        >
          Retour à la recherche
        </Link>
      </div>
    </div>
  );
}

function Document({
  icone,
  libelle,
  href,
}: {
  icone: React.ReactNode;
  libelle: string;
  href: string;
}) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      {icone}
      <span className="min-w-0 flex-1 text-corps text-encre">{libelle}</span>
      <a href={href} download className={classesBouton("primaire", "petit")}>
        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Télécharger
        <span className="sr-only"> : {libelle}</span>
      </a>
    </li>
  );
}

function Squelette() {
  return (
    <div role="status" aria-label="Chargement de la licence">
      <div className="size-14 rounded-full bg-surface" />
      <div className="mt-6 h-10 w-2/3 rounded bg-surface" />
      <div className="mt-4 h-5 w-full rounded bg-surface" />
      <div className="mt-8 h-28 rounded-xl bg-surface" />
    </div>
  );
}
