"use client";

import { Check, Download, Lock } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { classesBouton, LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { api, BASE_API, ErreurApi, messageOriginal } from "@/lib/api";
import { urlVoirSurLeSite, useTextesAttestation, type Attestation } from "@/lib/attestation";

type Etat =
  | { etat: "chargement" }
  | { etat: "pret"; attestation: Attestation }
  | { etat: "pas_signee"; message: string }
  | { etat: "erreur"; message: string };

/** C11 · Archive publiée : ce qui est en ligne, la preuve de la signature, ce qui reste bloqué. */
export function PagePublieeClient({ archiveId }: { archiveId: string }) {
  const t = useTranslations("archive_publiee");
  const ta = useTextesAttestation();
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
        // Le message d'origine (en français) sert de repère : le message affiché, lui, est traduit.
        if (e instanceof ErreurApi && e.statut === 404 && messageOriginal(e).includes("pas encore été signée")) {
          setEtat({ etat: "pas_signee", message: e.message });
        } else {
          setEtat({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur_chargement") });
        }
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` ne change pas pendant le chargement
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
          message={t("pas_signee", { message: etat.message })}
          action={
            <LienBouton href={`/archiveur/archives/${archiveId}/verifier/signer`} variante="secondaire" taille="petit">
              {t("aller_signature")}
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
    <div className="mx-auto max-w-[640px] pt-6 lg:mx-0 lg:ms-1 lg:pt-14">
      <span
        aria-hidden="true"
        className="flex size-14 items-center justify-center rounded-full bg-surface text-succes"
      >
        <Check className="size-6" strokeWidth={1.75} />
      </span>

      <h1 className="mt-8 text-h1 font-semibold">{ta.titreSequences(a.sequences_publiees)}</h1>
      <p className="mt-4 text-corps-large text-secondaire">
        {aucune ? t("aucune", { titre: a.archive.titre }) : t("visible", { titre: a.archive.titre })}
      </p>

      <section aria-label={t("attestation_aria")} className="mt-8 rounded-xl border border-bordure bg-surface px-6 py-4">
        <dl className="flex flex-col">
          <Ligne terme={t("signee_par")} valeur={a.nom_complet} />
          <Ligne terme={t("le")} valeur={ta.dateSignature(a.signe_le)} />
          <Ligne
            terme={t("attestation_signee")}
            valeur={
              <a
                href={`${BASE_API}/archives/${archiveId}/attestation.pdf`}
                download
                className={classesBouton("primaire", "petit")}
              >
                <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t("telecharger")}
              </a>
            }
          />
          <div className="flex flex-col gap-1 py-3">
            <dt className="text-corps text-secondaire">{t("empreinte")}</dt>
            <dd dir="ltr" className="font-narrow text-timecode break-all text-encre" data-testid="empreinte">
              {a.empreinte_sha256}
            </dd>
          </div>
        </dl>
        {!a.intacte && (
          <p role="alert" className="border-t border-bordure pt-3 text-petit text-erreur">
            {t("empreinte_alteree")}
          </p>
        )}
      </section>

      {bloquees.length > 0 && (
        <section aria-label={t("bloquees_aria")} className="mt-4 rounded-lg bg-surface px-5 py-3">
          <div className="flex items-center justify-between gap-6">
            <p className="flex min-w-0 items-center gap-3 text-petit text-encre">
              <Lock aria-hidden="true" className="size-4 shrink-0 text-secondaire" strokeWidth={1.75} />
              <span>{ta.phraseBloquees(bloquees)}</span>
            </p>
            <Link
              href={`/archiveur/archives/${archiveId}/verifier/droits`}
              className="shrink-0 text-petit font-medium text-encre underline underline-offset-2 hover:no-underline"
            >
              {t("ajouter_accord")}
            </Link>
          </div>
          <ul className="mt-2 flex flex-col gap-1 ps-7 text-petit text-secondaire">
            {bloquees.map((b) => (
              <li key={b.id}>{ta.detailBloquee(b)}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        {!aucune && <LienBouton href={urlVoirSurLeSite(a.archive)}>{t("voir_site")}</LienBouton>}
        <LienBouton href="/archiveur" variante="secondaire">
          {t("retour")}
        </LienBouton>
      </div>
    </div>
  );
}

function Ligne({ terme, valeur }: { terme: string; valeur: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-corps text-secondaire">{terme}</dt>
      <dd className="text-end text-corps font-medium text-encre">{valeur}</dd>
    </div>
  );
}

function Squelette() {
  const t = useTranslations("archive_publiee");
  return (
    <div role="status" aria-label={t("chargement")} className="mx-auto max-w-[640px] pt-6 lg:mx-0 lg:ms-1 lg:pt-14">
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
