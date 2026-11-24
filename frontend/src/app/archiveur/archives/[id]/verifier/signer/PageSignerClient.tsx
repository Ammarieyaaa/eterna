"use client";

import { Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { FilVerification } from "@/components/FilVerification";
import { api, ErreurApi } from "@/lib/api";
import { useFormats } from "@/lib/formats";
import { LOCALE_INTL } from "@/lib/i18n";
import {
  estCaseEtape,
  etapePrecedente,
  urlEtape,
  recapitulatif,
  texteEngagement,
  useNomEtape,
  type EtatVerification,
  type SequenceAVerifier,
} from "@/lib/verification";

type Moi = { nom: string; organisation: string | null; telephone: string | null };
type Archive = { id: string; titre: string; options_ia: Record<string, unknown> };
type Donnees = { archive: Archive; verification: EtatVerification; sequences: SequenceAVerifier[]; moi: Moi };
type Code = { expire_dans_s: number; mode_demo: boolean; code: string | null; envoye_a?: string | null };

type Etat = { etat: "chargement" } | { etat: "pret"; donnees: Donnees } | { etat: "erreur"; message: string };

/** Après la signature : C11, la confirmation de publication et la preuve de la signature. */
export function urlApresSignature(archiveId: string): string {
  return `/archiveur/archives/${archiveId}/publiee`;
}

/** C10 · Dernière étape : récapitulatif, engagement, signature (case, nom, code), puis publication. */
export function PageSignerClient({ archiveId }: { archiveId: string }) {
  const t = useTranslations("signer");
  const f = useFormats();
  const nomEtape = useNomEtape();
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [cochees, setCochees] = useState<Set<string>>(new Set());
  const [certifie, setCertifie] = useState(false);
  const [nom, setNom] = useState("");
  const [code, setCode] = useState("");
  const [envoiCode, setEnvoiCode] = useState<Code | null>(null);
  const [erreurCode, setErreurCode] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    Promise.all([
      api.lire<Archive>(`/archives/${archiveId}`),
      api.lire<EtatVerification>(`/archives/${archiveId}/verification`),
      api.lire<SequenceAVerifier[]>(`/archives/${archiveId}/sequences`),
      api.lire<Moi>("/comptes/moi"),
    ])
      .then(([archive, verification, sequences, moi]) => {
        if (annule) return;
        setEtat({ etat: "pret", donnees: { archive, verification, sequences, moi } });
        setNom((n) => n || moi.nom);
      })
      .catch((e: unknown) => {
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur_chargement") });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` ne change pas pendant le chargement
  }, [archiveId, essai]);

  const demanderCode = useCallback(async () => {
    setErreurCode(null);
    try {
      const reponse = await api.creer<Code>(`/archives/${archiveId}/signature/code`, {});
      setEnvoiCode(reponse);
      if (reponse.mode_demo && reponse.code) setCode(reponse.code);
    } catch (e) {
      setErreurCode(e instanceof Error ? e.message : t("code_echec"));
    }
  }, [archiveId, t]);

  if (etat.etat === "chargement") return <Squelette />;
  if (etat.etat === "erreur") {
    return (
      <EtatEcran
        etat="erreur"
        message={etat.message}
        reessayer={() => setEssai((n) => n + 1)}
        className="mx-auto max-w-[1100px]"
      />
    );
  }

  const { archive, verification, sequences, moi } = etat.donnees;

  if (verification.statut_archive !== "a_verifier") {
    const message = verification.statut_archive === "publiee" ? t("deja_publiee") : t("pas_prete");
    return (
      <div className="mx-auto max-w-[1100px]">
        <EtatEcran
          etat="vide"
          message={message}
          action={
            <LienBouton href="/archiveur/archives" variante="secondaire" taille="petit">
              {t("retour_archives")}
            </LienBouton>
          }
        />
      </div>
    );
  }

  // Étapes requises pas encore validées : sous-titres à relire dans C7, les autres cochées ici (C5, C6, C8, C9 en P1).
  const aValider = verification.etapes.filter((e) => e.requise && !e.validee);
  const aCocher = aValider.filter((e) => e.etape !== "sous_titres");
  const sousTitresARelire = aValider.find((e) => e.etape === "sous_titres");
  const recap = recapitulatif(sequences);
  const options = archive.options_ia ?? {};
  const sansSequence = sequences.length === 0;
  const pret =
    !envoi &&
    !sansSequence &&
    !sousTitresARelire &&
    aCocher.every((e) => cochees.has(e.etape)) &&
    certifie &&
    nom.trim() !== "" &&
    /^\d{6}$/.test(code);

  async function signer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const etapes = aCocher.map((x) => x.etape);
      if (etapes.length) await api.creer(`/archives/${archiveId}/verification`, { etapes });
      await api.creer(`/archives/${archiveId}/signature`, { certifie, nom_complet: nom.trim(), code });
      router.push(urlApresSignature(archiveId));
    } catch (x) {
      setEnvoi(false);
      setErreur(messageSignature(x));
    }
  }

  /** Message de l'API, avec les étapes manquantes en clair pour un 409. */
  function messageSignature(erreur: unknown): string {
    if (erreur instanceof ErreurApi) {
      const detail = (erreur.details as { detail?: unknown } | null)?.detail as
        | { message?: string; etapes_manquantes?: string[] }
        | string
        | undefined;
      if (erreur.statut === 409 && detail && typeof detail === "object") {
        const noms = (detail.etapes_manquantes ?? []).map((e) => {
          const etape = verification.etapes.find((x) => x.etape === e);
          return etape ? nomEtape.verification(etape) : e;
        });
        return noms.length
          ? t("etapes_manquantes", { message: detail.message ?? t("signature_impossible"), etapes: f.liste(noms) })
          : (detail.message ?? erreur.message);
      }
      return erreur.message;
    }
    return erreur instanceof Error ? erreur.message : t("signature_echouee");
  }

  const prixTexte =
    recap.prixMin === null || recap.prixMax === null
      ? null
      : recap.prixMin === recap.prixMax
        ? f.prix(recap.prixMin)
        : t("recap.prix_fourchette", { min: f.prix(recap.prixMin), max: f.prix(recap.prixMax) });
  const engagement = {
    nom,
    organisation: moi.organisation,
    nombre: recap.publiees,
    titres: options.titres !== false,
    sousTitres: verification.etapes.some((e) => e.etape === "sous_titres" && e.requise),
    prix: recap.prixMin !== null,
  };

  return (
    <form onSubmit={signer} noValidate className="mx-auto max-w-[1100px]">
      <FilVerification titreArchive={archive.titre} etapes={verification.etapes} actuelle="signature" />

      <h1 className="mt-10 text-h1 font-semibold">{t("titre")}</h1>
      <p className="mt-2 text-corps-large text-secondaire">{t("intro")}</p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="titre-recap" className="rounded-xl border border-bordure bg-surface p-6">
            <h2 id="titre-recap" className="text-h3 font-semibold">
              {t("recap.titre")}
            </h2>
            <dl className="mt-3 flex flex-col">
              <Ligne terme={t("recap.publiees")} valeur={f.nombre(recap.publiees)} />
              <Ligne
                terme={t("recap.bloquees")}
                valeur={recap.bloquees ? t("recap.bloquees_valeur", { n: recap.bloquees }) : t("recap.aucune")}
              />
              {options.titres !== false && (
                <Ligne
                  terme={t("recap.titres")}
                  valeur={
                    verification.etapes.some((e) => e.etape === "titres" && e.validee)
                      ? t("recap.relus")
                      : t("recap.a_confirmer")
                  }
                />
              )}
              <Ligne terme={t("recap.prix")} valeur={prixTexte ? t("recap.prix_fixes", { prix: prixTexte }) : t("recap.prix_aucun")} />
              <Ligne terme={t("recap.usages")} valeur={recap.usagesPayants ? t("recap.usages_tous") : t("recap.usages_education")} />
            </dl>
          </section>

          {(aCocher.length > 0 || sousTitresARelire) && (
            <fieldset className="rounded-xl border border-bordure bg-surface p-6">
              <legend className="sr-only">{t("verifications_legende")}</legend>
              <h2 aria-hidden="true" className="text-h3 font-semibold">
                {t("verifications_titre")}
              </h2>
              <p className="mt-2 text-petit text-secondaire">{t("verifications_aide")}</p>
              <div className="mt-4 flex flex-col gap-3">
                {aCocher.map((e) => (
                  <CaseACocher
                    key={e.etape}
                    libelle={estCaseEtape(e.etape) ? t(`cases.${e.etape}`) : t("case_autre", { etape: nomEtape.verification(e) })}
                    aide={e.detail ?? undefined}
                    checked={cochees.has(e.etape)}
                    onChange={(x) =>
                      setCochees((s) => {
                        const suite = new Set(s);
                        if (x.target.checked) suite.add(e.etape);
                        else suite.delete(e.etape);
                        return suite;
                      })
                    }
                  />
                ))}
                {sousTitresARelire && (
                  <p className="text-petit text-erreur">
                    {t("sous_titres_a_relire")}{" "}
                    <Link
                      href={`/archiveur/archives/${archiveId}/verifier/sous-titres`}
                      className="text-encre underline"
                    >
                      {t("relire_sous_titres")}
                    </Link>
                  </p>
                )}
              </div>
            </fieldset>
          )}

          <section aria-labelledby="titre-engagement" className="rounded-xl bg-surface p-6">
            <h2 id="titre-engagement" className="text-petit text-secondaire">
              {t("engagement_titre")}
            </h2>
            {/* Le texte signé reste en français : c'est lui que garde l'attestation (valeur juridique). */}
            <p lang="fr" dir="ltr" className="mt-3 font-parole text-parole text-encre">
              {texteEngagement(engagement)}
            </p>
            {f.locale !== "fr" && <TraductionEngagement {...engagement} />}
          </section>
        </div>

        <section aria-labelledby="titre-signature" className="flex flex-col gap-4 self-start rounded-xl border border-bordure bg-surface p-6">
          <h2 id="titre-signature" className="text-h3 font-semibold">
            {t("signature_titre")}
          </h2>
          <CaseACocher libelle={t("certifie")} checked={certifie} onChange={(e) => setCertifie(e.target.checked)} />
          <Champ libelle={t("nom_complet")} dir="auto" value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" />

          {envoiCode?.mode_demo && (
            <p role="status" className="flex items-start gap-2 rounded-lg bg-surface p-3 text-petit text-encre">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <span>
                {t.rich("mode_demo", {
                  code: envoiCode.code ?? "",
                  fort: (texte) => (
                    <strong dir="ltr" className="font-semibold">
                      {texte}
                    </strong>
                  ),
                })}
              </span>
            </p>
          )}
          {envoiCode?.envoye_a && (
            <p role="status" className="flex items-start gap-2 rounded-lg bg-surface p-3 text-petit text-encre">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <span>
                {t("code_envoye", { adresse: envoiCode.envoye_a })}
              </span>
            </p>
          )}
          <Champ
            libelle={envoiCode?.envoye_a ? t("code_recu_a", { adresse: envoiCode.envoye_a }) : t("code_recu")}
            inputMode="numeric"
            dir="ltr"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) =>
              setCode(
                e.target.value
                  .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
                  .replace(/\D/g, "")
                  .slice(0, 6),
              )
            }
            erreur={erreurCode ?? undefined}
          />
          <button
            type="button"
            onClick={demanderCode}
            className="self-start text-petit text-encre underline hover:no-underline"
          >
            {envoiCode ? t("renvoyer_code") : t("recevoir_code")}
          </button>

          <p className="text-petit text-secondaire">{t("attestation_aide")}</p>
          {sansSequence && <p className="text-petit text-erreur">{t("sans_sequence")}</p>}
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
          <Bouton type="submit" disabled={!pret} className="w-full">
            {envoi ? t("signature_en_cours") : t("signer")}
          </Bouton>
        </section>
      </div>

      <div className="mt-8">
        <LienBouton
          href={urlEtape(archiveId, etapePrecedente(verification.etapes, "signature") ?? "sequences")}
          variante="secondaire"
        >
          {t("etape_precedente")}
        </LienBouton>
      </div>
    </form>
  );
}

/**
 * Traduction de l'engagement, pour comprendre ce qu'on signe. Seul le texte français est signé
 * et gardé dans l'attestation : la traduction le dit.
 */
function TraductionEngagement(p: Parameters<typeof texteEngagement>[0]) {
  const t = useTranslations("signer.traduction");
  const f = useFormats();
  const relus = [
    ...(p.titres ? [t("relu.titres")] : []),
    t("relu.transcription"),
    ...(p.sousTitres ? [t("relu.sous_titres")] : []),
  ];
  const liste = new Intl.ListFormat(LOCALE_INTL[f.locale], { type: "conjunction" }).format(relus);
  return (
    <div className="mt-4 border-t border-bordure pt-4">
      <p className="text-petit text-secondaire">{t("titre")}</p>
      <p className="mt-2 text-corps text-encre">
        {t("texte", {
          nom: p.nom.trim() || "…",
          organisation: p.organisation ?? "",
          avecOrganisation: p.organisation ? "oui" : "non",
          relu: liste,
          n: p.nombre,
          prix: p.prix ? "oui" : "non",
        })}
      </p>
    </div>
  );
}

function Ligne({ terme, valeur }: { terme: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-corps text-secondaire">{terme}</dt>
      <dd className="text-end text-corps text-encre">{valeur}</dd>
    </div>
  );
}

function Squelette() {
  const t = useTranslations("signer");
  return (
    <div role="status" aria-label={t("chargement")} className="mx-auto max-w-[1100px]">
      <div className="h-4 w-1/3 rounded bg-surface" />
      <div className="mt-6 h-6 w-2/3 rounded bg-surface" />
      <div className="mt-10 h-10 w-1/3 rounded bg-surface" />
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
        <div className="h-64 rounded-xl bg-surface" />
        <div className="h-64 rounded-xl bg-surface" />
      </div>
    </div>
  );
}
