"use client";

import { Check, Download, FileCheck, FileText } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { classesBouton, LienBouton } from "@/components/Bouton";
import { CadrePellicule } from "@/components/EnTeteParcours";
import { EtatEcran } from "@/components/EtatEcran";
import { api, BASE_API, ErreurApi } from "@/lib/api";
import { useFormats } from "@/lib/formats";
import { useTextesLicence, type Licence } from "@/lib/licences";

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
  const t = useTranslations("confirmation");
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
            ? t("introuvable")
            : e instanceof Error
              ? e.message
              : t("chargement_echoue");
        setEtat({ etat: "erreur", message });
      });
    return () => {
      annule = true;
    };
  }, [licenceId, essai, t]);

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
  const t = useTranslations("confirmation");
  const f = useFormats();
  const textes = useTextesLicence();
  if (licence.statut !== "active") {
    return (
      <EtatEcran
        etat="vide"
        message={
          licence.usage === "education" ? t("education_en_cours") : t("pas_active")
        }
        action={
          <Link href="/recherche" className="text-petit text-encre underline">
            {t("retour_recherche")}
          </Link>
        }
      />
    );
  }

  const titre = licence.sequence_titre ?? t("cette_sequence");
  const usage = textes.phrase(licence.usage);
  return (
    <div className="rounded-2xl border border-bordure bg-surface p-8 sm:p-10">
      {/* La séquence obtenue, dans sa pellicule, avec la coche de la licence posée dessus. */}
      <div className="relative w-full max-w-[300px]">
        <CadrePellicule vignette={licence.vignette} />
        <span
          aria-hidden="true"
          className="absolute -end-4 -bottom-4 inline-flex size-14 items-center justify-center rounded-full border-4 border-surface bg-succes text-inverse"
        >
          <Check className="size-6" strokeWidth={2.25} />
        </span>
      </div>
      <h1 className="mt-6 text-h1 font-semibold">{t("titre")}</h1>
      <p className="mt-4 text-corps-large text-secondaire">
        {licence.fin
          ? t("utiliser_jusqu_au", { titre, usage, date: f.dateLongue(licence.fin) })
          : t("utiliser", { titre, usage })}
      </p>

      <div className="mt-6">
        <LienBouton href={`/licences/${licence.id}/telechargement`}>
          <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t("telecharger_video")}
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
          libelle={t("attestation", { numero: licence.numero })}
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
            libelle={t("facture", { numero: licence.facture_numero })}
            href={`${BASE_API}/licences/${licence.id}/facture.pdf`}
          />
        )}
      </ul>

      <p className="mt-5 text-petit text-secondaire">
        {courriel ? t("pas_de_courriel_a", { courriel }) : t("pas_de_courriel")}
      </p>

      <div className="mt-6 flex flex-wrap gap-6">
        <Link
          href="/mon-espace"
          className="text-petit text-encre underline hover:no-underline"
        >
          {t("voir_licences")}
        </Link>
        <Link
          href="/recherche"
          className="text-petit text-secondaire underline hover:text-encre"
        >
          {t("retour_recherche")}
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
  const t = useTranslations("confirmation");
  return (
    <li className="flex items-center gap-3 py-2.5">
      {icone}
      <span className="min-w-0 flex-1 text-corps text-encre">{libelle}</span>
      <a href={href} download className={classesBouton("primaire", "petit")}>
        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
        {t("telecharger")}
        <span className="sr-only">{t("telecharger_sr", { libelle })}</span>
      </a>
    </li>
  );
}

function Squelette() {
  const t = useTranslations("confirmation");
  return (
    <div role="status" aria-label={t("chargement")}>
      <div className="size-14 rounded-full bg-surface" />
      <div className="mt-6 h-10 w-2/3 rounded bg-surface" />
      <div className="mt-4 h-5 w-full rounded bg-surface" />
      <div className="mt-8 h-28 rounded-xl bg-surface" />
    </div>
  );
}
