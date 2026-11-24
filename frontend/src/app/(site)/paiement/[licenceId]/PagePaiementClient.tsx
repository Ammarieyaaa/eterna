"use client";

import { AlertCircle, Lock, ShieldCheck } from "lucide-react";
import { EnTeteParcours } from "@/components/EnTeteParcours";
import Link from "next/link";
import { LienDocument } from "@/components/LienDocument";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import { useTextesLicence, type Licence } from "@/lib/licences";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type MoyenPaiement = "carte" | "edinar" | "flouci" | "paypal";

type EtatPage =
  | { etat: "chargement" }
  | { etat: "pret"; licence: Licence }
  | { etat: "erreur"; message: string }
  | { etat: "vide" };

// ---------------------------------------------------------------------------
// Données des moyens de paiement
// ---------------------------------------------------------------------------

/** Moyens de paiement, dans l'ordre ; titres et sous-titres : « paiement.moyens.<id> ». */
const MOYENS: MoyenPaiement[] = ["flouci", "carte", "edinar", "paypal"];

// ---------------------------------------------------------------------------
// Composant principal
// ---------------------------------------------------------------------------

/** B5 · Paiement simulé d'une licence. Route : /paiement/[licenceId] */
export function PagePaiementClient({
  licenceId,
  connecte,
}: {
  licenceId: string;
  connecte: boolean;
}) {
  const t = useTranslations("paiement");
  const f = useFormats();
  const textes = useTextesLicence();
  const router = useRouter();
  const [etat, setEtat] = useState<EtatPage>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [moyen, setMoyen] = useState<MoyenPaiement>("flouci");
  // Flouci branché (clés configurées côté API) : vrai paiement sur la page de Flouci.
  const [flouciActif, setFlouciActif] = useState(false);
  const [flouciTest, setFlouciTest] = useState(true);
  useEffect(() => {
    api
      .lire<{ actif: boolean; test?: boolean }>("/paiements/flouci")
      .then((r) => {
        setFlouciActif(Boolean(r?.actif));
        setFlouciTest(r?.test !== false);
      })
      .catch(() => setFlouciActif(false));
  }, []);
  const parFlouci = moyen === "flouci" && flouciActif;
  const [envoi, setEnvoi] = useState(false);
  const [erreurPaiement, setErreurPaiement] = useState<string | null>(null);

  // Chargement de la licence depuis l'API
  useEffect(() => {
    if (!connecte) {
      router.push(
        `/connexion?suite=${encodeURIComponent(`/paiement/${licenceId}`)}`,
      );
      return;
    }
    let annule = false;
    setEtat({ etat: "chargement" });
    api
      .lire<Licence>(`/licences/${licenceId}`)
      .then((licence) => {
        if (annule) return;
        if (!licence) {
          setEtat({ etat: "vide" });
          return;
        }
        setEtat({ etat: "pret", licence });
      })
      .catch((e: unknown) => {
        if (annule) return;
        const message =
          e instanceof ErreurApi &&
          (e.code === "introuvable" || e.code === "interdit")
            ? t("introuvable_compte")
            : e instanceof Error
              ? e.message
              : t("chargement_echoue");
        setEtat({ etat: "erreur", message });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [licenceId, essai, connecte]);

  // Flouci branché : redirection vers sa page de paiement (aucune donnée bancaire ici).
  // Sinon, paiement simulé : seul le moyen est envoyé à l'API, jamais les données de carte.
  async function payer() {
    if (etat.etat !== "pret" || envoi) return;
    setEnvoi(true);
    setErreurPaiement(null);
    try {
      if (parFlouci) {
        const { payment_id, lien } = await api.creer<{
          payment_id: string;
          lien: string;
        }>(`/licences/${licenceId}/paiement/flouci`, {});
        try {
          sessionStorage.setItem(`eterna:flouci:${licenceId}`, payment_id);
        } catch {
          // Navigation privée : Flouci renvoie aussi l'identifiant dans l'adresse de retour.
        }
        window.location.assign(lien);
        return;
      }
      await api.creer(`/licences/${licenceId}/paiement`, { moyen });
      router.push(`/licences/${licenceId}/confirmation`);
    } catch (e) {
      setEnvoi(false);
      setErreurPaiement(
        e instanceof ErreurApi && e.code === "interdit"
          ? t("interdit")
          : e instanceof ErreurApi && e.code === "introuvable"
            ? t("introuvable")
            : e instanceof Error
              ? e.message
              : t("echec"),
      );
    }
  }

  // -------------------------------------------------------------------------
  // Rendu selon l'état
  // -------------------------------------------------------------------------

  if (etat.etat === "chargement") return <Squelette />;

  if (etat.etat === "erreur") {
    return (
      <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16">
        <EtatEcran
          etat="erreur"
          message={etat.message}
          reessayer={() => setEssai((n) => n + 1)}
        />
      </div>
    );
  }

  if (etat.etat === "vide") {
    return (
      <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16">
        <EtatEcran
          etat="vide"
          message={t("aucune")}
          action={
            <Link
              href="/recherche"
              className="text-petit text-encre underline hover:no-underline"
            >
              {t("retour_recherche")}
            </Link>
          }
        />
      </div>
    );
  }

  const { licence } = etat;
  const usageLabel = textes.libelle(licence.usage);
  const duree = textes.duree(licence.debut, licence.fin);

  return (
    <div className="pb-24">
      <EnTeteParcours
        retour={{
          href: `/sequences/${licence.sequence_id}/licence`,
          libelle: t("retour_licence"),
        }}
        titre={t("titre")}
        sequence={{
          titre: licence.sequence_titre ?? t("sequence"),
          detail: licence.archiveur ? t("depose_par", { archiveur: licence.archiveur }) : null,
          vignette: licence.vignette,
        }}
        etape={1}
      />
      <div className="mx-auto max-w-[1440px] px-6 pt-8 lg:px-16">
        {/* Bandeau paiement simulé */}
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg border border-bordure bg-surface px-4 py-3 text-petit text-encre"
        >
          <AlertCircle
            aria-hidden="true"
            className="size-4 shrink-0 text-secondaire"
            strokeWidth={1.75}
          />
          {parFlouci ? (
            <span>
              {t.rich(flouciTest ? "bandeau_flouci_test" : "bandeau_flouci", {
                fort: (texte) => <strong className="font-medium">{texte}</strong>,
              })}
            </span>
          ) : (
            <span>
              {t.rich("bandeau_simule", {
                fort: (texte) => <strong className="font-medium">{texte}</strong>,
              })}
            </span>
          )}
        </div>

        {/* Corps : formulaire + récapitulatif */}
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
          {/* ---- Colonne gauche : moyen + formulaire ---- */}
          <div className="flex min-w-0 flex-col gap-6">
            {/* Choix du moyen */}
            <fieldset>
              <legend className="text-h3 font-semibold">{t("moyen")}</legend>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {MOYENS.map((m) => (
                  <label
                    key={m}
                    className={cx(
                      "flex cursor-pointer flex-col gap-1 rounded-xl border px-4 py-3 transition-colors",
                      "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-encre",
                      moyen === m
                        ? "border-encre bg-surface"
                        : "border-bordure hover:bg-surface/60",
                    )}
                  >
                    <input
                      type="radio"
                      name="moyen"
                      value={m}
                      checked={moyen === m}
                      onChange={() => setMoyen(m)}
                      className="sr-only"
                    />
                    <span className="text-corps font-medium text-encre">{t(`moyens.${m}.titre`)}</span>
                    <span className="text-petit text-secondaire">{t(`moyens.${m}.sous_titre`)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Formulaire selon le moyen */}
            <FormulaireMoyen moyen={moyen} flouciActif={flouciActif} />
          </div>

          {/* ---- Colonne droite : récapitulatif ---- */}
          <aside
            aria-labelledby="titre-commande"
            className="self-start rounded-xl border border-bordure p-7"
          >
            <h2 id="titre-commande" className="text-h3 font-semibold">
              {t("commande")}
            </h2>

            {/* Vignette + titre */}
            <div className="mt-5 flex items-center gap-4">
              {licence.sequence_titre ? (
                <div className="relative aspect-[16/9] w-24 shrink-0 overflow-hidden rounded-md bg-sureleve">
                  {/* La vignette est servie par l'API, jamais stockée en local */}
                  <div
                    className="size-full rounded-md bg-sureleve"
                    aria-hidden="true"
                  />
                </div>
              ) : (
                <div
                  className="aspect-[16/9] w-24 shrink-0 rounded-md bg-sureleve"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <p className="truncate text-corps font-medium text-encre">
                  {licence.sequence_titre ?? t("sequence")}
                </p>
                <p className="text-petit text-secondaire">{f.liste([usageLabel, duree])}</p>
              </div>
            </div>

            {/* Lignes de prix */}
            <dl className="mt-5 border-t border-bordure pt-4">
              <LignePrix terme={t("licence")} valeur={f.prix(licence.prix_millimes)} />
              <LignePrix terme={t("frais")} valeur={f.prix(0)} />
            </dl>

            {/* Total */}
            <div className="mt-4 flex items-baseline justify-between border-t border-bordure pt-4">
              <span className="text-corps font-medium text-encre">{t("total")}</span>
              <span className="text-h2 font-bold text-encre">{f.prix(licence.prix_millimes)}</span>
            </div>

            {/* Commission (règle 11) */}
            {licence.prix_millimes > 0 && (
              <p className="mt-2 text-petit text-secondaire">
                {t("dont", {
                  part_archiveur: f.prix(licence.part_archiveur_millimes),
                  part_eterna: f.prix(licence.part_eterna_millimes),
                })}
              </p>
            )}

            {/* Bouton payer */}
            {erreurPaiement && (
              <p role="alert" className="mt-4 text-petit text-erreur">
                {erreurPaiement}
              </p>
            )}
            <Bouton
              className="mt-5 w-full"
              disabled={envoi}
              onClick={payer}
              aria-busy={envoi}
            >
              {envoi
                ? parFlouci
                  ? t("ouverture_flouci")
                  : t("paiement_en_cours")
                : t("payer", { montant: f.prix(licence.prix_millimes) })}
            </Bouton>

            {/* Mention sécurité */}
            <p className="mt-3 flex items-start gap-2 text-petit text-secondaire">
              <Lock
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
                strokeWidth={1.75}
              />
              {parFlouci ? t("securite_flouci") : t("securite_simule")}
            </p>
            <p className="mt-1 text-petit text-secondaire">
              {t.rich("en_payant", {
                lien: (texte) => (
                  <LienDocument document="conditions" className="underline hover:no-underline">
                    {texte}
                  </LienDocument>
                ),
              })}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formulaires selon le moyen de paiement
// ---------------------------------------------------------------------------

/** Formulaire affiché selon le moyen choisi. Les champs carte n'ont jamais d'attribut `name`
 *  et ne sont jamais soumis à l'API (Règle : aucune donnée bancaire ne quitte le navigateur). */
function FormulaireMoyen({
  moyen,
  flouciActif,
}: {
  moyen: MoyenPaiement;
  flouciActif: boolean;
}) {
  if (moyen === "carte") return <FormulaireCarte />;
  if (moyen === "edinar") return <FormulaireEDinar />;
  if (moyen === "flouci")
    return flouciActif ? <FormulaireFlouciReel /> : <FormulaireFlouci />;
  if (moyen === "paypal") return <FormulairePayPal />;
  return null;
}

/** Valeurs de démonstration affichées à la place d'une vraie carte (le nom est traduit). */
export const CARTE_DEMO = {
  numero: "4242 4242 4242 4242",
  expiration: "12/30",
  cvv: "123",
};

/**
 * Carte bancaire, démonstration seulement : les champs sont pré-remplis avec une carte fictive
 * et ne se modifient pas. Personne ne tape sa vraie carte, et rien n'est envoyé à l'API.
 */
function FormulaireCarte() {
  const t = useTranslations("paiement");
  const champ = (libelle: string, valeur: string) => (
    <div className="flex flex-col gap-1.5">
      <span className="text-petit font-medium text-encre">{libelle}</span>
      <input
        type="text"
        value={valeur}
        readOnly
        disabled
        aria-label={t("carte_aria", { libelle })}
        // Numéro, date et code s'écrivent de gauche à droite, même en arabe.
        dir="ltr"
        className={classesSaisie}
      />
    </div>
  );
  return (
    <div
      role="group"
      aria-label={t("carte_groupe")}
      className="flex flex-col gap-4"
    >
      <p className="rounded-lg bg-surface px-4 py-3 text-petit text-encre">
        {t("carte_fictive")}
      </p>
      {champ(t("carte_numero"), CARTE_DEMO.numero)}
      <div className="grid grid-cols-2 gap-4">
        {champ(t("carte_expiration"), CARTE_DEMO.expiration)}
        {champ(t("carte_cvv"), CARTE_DEMO.cvv)}
      </div>
      {champ(t("carte_nom"), t("carte_nom_demo"))}
    </div>
  );
}

/** e-DINAR : instructions de paiement de La Poste tunisienne. */
function FormulaireEDinar() {
  const t = useTranslations("paiement");
  return (
    <div
      role="group"
      aria-label={t("edinar_aria")}
      className="rounded-xl border border-bordure p-6"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-secondaire"
          strokeWidth={1.5}
        />
        <div>
          <p className="text-corps font-medium text-encre">
            {t("edinar_titre")}
          </p>
          <p className="mt-2 text-petit text-secondaire">{t("edinar_texte")}</p>
        </div>
      </div>
    </div>
  );
}

/** Flouci branché : redirection vers la page de paiement hébergée par Flouci. */
function FormulaireFlouciReel() {
  const t = useTranslations("paiement");
  return (
    <div
      role="group"
      aria-label={t("flouci_aria")}
      className="rounded-xl border border-bordure p-6"
    >
      <p className="text-corps font-medium text-encre">Flouci</p>
      <p className="mt-2 text-petit text-secondaire">{t("flouci_reel")}</p>
    </div>
  );
}

/** Flouci : code QR simulé (clés Flouci absentes). */
function FormulaireFlouci() {
  const t = useTranslations("paiement");
  return (
    <div
      role="group"
      aria-label={t("flouci_aria")}
      className="rounded-xl border border-bordure p-6"
    >
      <p className="text-corps font-medium text-encre">
        {t("flouci_appli")}
      </p>
      <p className="mt-2 text-petit text-secondaire">{t("flouci_simule")}</p>
      {/* Code QR de démonstration : aucune transaction réelle */}
      <div
        aria-label={t("qr_aria")}
        className="mt-4 flex size-32 items-center justify-center rounded-lg border border-bordure bg-surface text-petit text-secondaire"
      >
        {t("qr_demo")}
      </div>
    </div>
  );
}

/** PayPal : instructions. */
function FormulairePayPal() {
  const t = useTranslations("paiement");
  return (
    <div
      role="group"
      aria-label={t("paypal_aria")}
      className="rounded-xl border border-bordure p-6"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-secondaire"
          strokeWidth={1.5}
        />
        <div>
          <p className="text-corps font-medium text-encre">
            {t("paypal_titre")}
          </p>
          <p className="mt-2 text-petit text-secondaire">{t("paypal_texte")}</p>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Composants utilitaires
// ---------------------------------------------------------------------------

function LignePrix({ terme, valeur }: { terme: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-corps text-secondaire">{terme}</dt>
      <dd className="text-end text-corps text-encre">{valeur}</dd>
    </div>
  );
}

/** Squelette de chargement (blocs gris). */
function Squelette() {
  const t = useTranslations("paiement");
  return (
    <div
      role="status"
      aria-label={t("chargement")}
      className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16"
    >
      <div className="h-4 w-32 rounded bg-surface" />
      <div className="mt-5 h-10 w-1/4 rounded bg-surface" />
      <div className="mt-4 h-12 w-full rounded-lg bg-surface" />
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-4">
          <div className="h-6 w-40 rounded bg-surface" />
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-surface" />
            ))}
          </div>
          <div className="h-48 rounded-xl bg-surface" />
        </div>
        <div className="h-80 rounded-xl bg-surface" />
      </div>
    </div>
  );
}
