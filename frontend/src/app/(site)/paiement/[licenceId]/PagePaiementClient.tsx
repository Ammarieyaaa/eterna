"use client";

import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { dureeLicence, USAGES_LICENCE, type Licence } from "@/lib/licences";
import { formaterPrix } from "@/lib/recherche";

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

const MOYENS: Array<{
  id: MoyenPaiement;
  titre: string;
  sousTitre: string;
}> = [
  { id: "carte", titre: "Carte bancaire", sousTitre: "Visa, Mastercard" },
  { id: "edinar", titre: "e-DINAR", sousTitre: "La Poste tunisienne" },
  { id: "flouci", titre: "Flouci", sousTitre: "Application mobile" },
  { id: "paypal", titre: "PayPal", sousTitre: "Compte PayPal" },
];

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
  const router = useRouter();
  const [etat, setEtat] = useState<EtatPage>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [moyen, setMoyen] = useState<MoyenPaiement>("carte");
  const [envoi, setEnvoi] = useState(false);
  const [erreurPaiement, setErreurPaiement] = useState<string | null>(null);

  // Chargement de la licence depuis l'API
  useEffect(() => {
    if (!connecte) {
      router.push(`/connexion?suite=${encodeURIComponent(`/paiement/${licenceId}`)}`);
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
          e instanceof ErreurApi && (e.code === "introuvable" || e.code === "interdit")
            ? "Cette licence est introuvable dans votre compte."
            : e instanceof Error
              ? e.message
              : "Le chargement a échoué.";
        setEtat({ etat: "erreur", message });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [licenceId, essai, connecte]);

  // Paiement simulé : seul le moyen est envoyé à l'API, jamais les données de carte.
  async function payer() {
    if (etat.etat !== "pret" || envoi) return;
    setEnvoi(true);
    setErreurPaiement(null);
    try {
      await api.creer(`/licences/${licenceId}/paiement`, { moyen });
      router.push(`/licences/${licenceId}/confirmation`);
    } catch (e) {
      setEnvoi(false);
      setErreurPaiement(
        e instanceof ErreurApi && e.code === "interdit"
          ? "Vous n'êtes pas autorisé à payer cette licence."
          : e instanceof ErreurApi && e.code === "introuvable"
            ? "Cette licence est introuvable."
            : e instanceof Error
              ? e.message
              : "Le paiement n'a pas pu être effectué. Réessayez.",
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
        <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />
      </div>
    );
  }

  if (etat.etat === "vide") {
    return (
      <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16">
        <EtatEcran
          etat="vide"
          message="Aucune licence trouvée. Retournez à la recherche pour en créer une."
          action={
            <Link href="/recherche" className="text-petit text-encre underline hover:no-underline">
              Retour à la recherche
            </Link>
          }
        />
      </div>
    );
  }

  const { licence } = etat;
  const usageLabel =
    USAGES_LICENCE.find((u) => u.usage === licence.usage)?.libelle ?? licence.usage;
  const duree = dureeLicence(licence.debut, licence.fin);

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16">
      {/* Lien retour */}
      <Link
        href={`/sequences/${licence.sequence_id}/licence`}
        className="inline-flex items-center gap-2 rounded-sm text-petit text-secondaire hover:text-encre"
      >
        <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
        Retour à la licence
      </Link>

      {/* Titre */}
      <h1 className="mt-4 text-h1 font-semibold">Paiement</h1>

      {/* Bandeau paiement simulé */}
      <div
        role="status"
        className="mt-4 flex items-center gap-2 rounded-lg border border-bordure bg-surface px-4 py-3 text-petit text-encre"
      >
        <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-secondaire" strokeWidth={1.75} />
        <span>
          <strong className="font-medium">Paiement simulé pour la démo</strong> — aucune somme
          n&apos;est prélevée et aucun numéro de carte n&apos;est enregistré.
        </span>
      </div>

      {/* Corps : formulaire + récapitulatif */}
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        {/* ---- Colonne gauche : moyen + formulaire ---- */}
        <div className="flex min-w-0 flex-col gap-6">
          {/* Choix du moyen */}
          <fieldset>
            <legend className="text-h3 font-semibold">Moyen de paiement</legend>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {MOYENS.map((m) => (
                <label
                  key={m.id}
                  className={cx(
                    "flex cursor-pointer flex-col gap-1 rounded-xl border px-4 py-3 transition-colors",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-encre",
                    moyen === m.id ? "border-encre bg-surface" : "border-bordure hover:bg-surface/60",
                  )}
                >
                  <input
                    type="radio"
                    name="moyen"
                    value={m.id}
                    checked={moyen === m.id}
                    onChange={() => setMoyen(m.id)}
                    className="sr-only"
                  />
                  <span className="text-corps font-medium text-encre">{m.titre}</span>
                  <span className="text-petit text-secondaire">{m.sousTitre}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {/* Formulaire selon le moyen */}
          <FormulaireMoyen moyen={moyen} />
        </div>

        {/* ---- Colonne droite : récapitulatif ---- */}
        <aside
          aria-labelledby="titre-commande"
          className="self-start rounded-xl border border-bordure p-7"
        >
          <h2 id="titre-commande" className="text-h3 font-semibold">
            Votre commande
          </h2>

          {/* Vignette + titre */}
          <div className="mt-5 flex items-center gap-4">
            {licence.sequence_titre ? (
              <div className="relative aspect-[16/9] w-24 shrink-0 overflow-hidden rounded-md bg-sureleve">
                {/* La vignette est servie par l'API, jamais stockée en local */}
                <div className="size-full rounded-md bg-sureleve" aria-hidden="true" />
              </div>
            ) : (
              <div
                className="aspect-[16/9] w-24 shrink-0 rounded-md bg-sureleve"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-corps font-medium text-encre">
                {licence.sequence_titre ?? "Séquence"}
              </p>
              <p className="text-petit text-secondaire">
                {usageLabel}
                {duree ? `, ${duree}` : ""}
              </p>
            </div>
          </div>

          {/* Lignes de prix */}
          <dl className="mt-5 border-t border-bordure pt-4">
            <LignePrix terme="Licence" valeur={formaterPrix(licence.prix_millimes)} />
            <LignePrix terme="Frais" valeur="0 DT" />
          </dl>

          {/* Total */}
          <div className="mt-4 flex items-baseline justify-between border-t border-bordure pt-4">
            <span className="text-corps font-medium text-encre">Total</span>
            <span className="text-h2 font-bold text-encre">
              {formaterPrix(licence.prix_millimes)}
            </span>
          </div>

          {/* Commission — Règle 11 */}
          {licence.prix_millimes > 0 && (
            <p className="mt-2 text-petit text-secondaire">
              dont {formaterPrix(licence.part_archiveur_millimes)} pour l&apos;archiveur et{" "}
              {formaterPrix(licence.part_eterna_millimes)} pour Eterna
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
            {envoi ? "Paiement en cours…" : `Payer ${formaterPrix(licence.prix_millimes)}`}
          </Bouton>

          {/* Mention sécurité */}
          <p className="mt-3 flex items-start gap-2 text-petit text-secondaire">
            <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
            Paiement chiffré. Eterna ne garde pas les numéros de carte.
          </p>
          <p className="mt-1 text-petit text-secondaire">
            En payant, vous acceptez les{" "}
            <Link href="/conditions" target="_blank" className="underline hover:no-underline">
              conditions de la licence
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Formulaires selon le moyen de paiement
// ---------------------------------------------------------------------------

/** Formulaire affiché selon le moyen choisi. Les champs carte n'ont jamais d'attribut `name`
 *  et ne sont jamais soumis à l'API (Règle : aucune donnée bancaire ne quitte le navigateur). */
function FormulaireMoyen({ moyen }: { moyen: MoyenPaiement }) {
  if (moyen === "carte") return <FormulaireCarte />;
  if (moyen === "edinar") return <FormulaireEDinar />;
  if (moyen === "flouci") return <FormulaireFlouci />;
  if (moyen === "paypal") return <FormulairePayPal />;
  return null;
}

/** Carte bancaire — les champs n'ont pas de `name` et ne sont jamais envoyés à l'API. */
function FormulaireCarte() {
  // État local uniquement ; aucune donnée ne quitte le navigateur.
  const [numero, setNumero] = useState("");
  const [expiration, setExpiration] = useState("");
  const [cvv, setCvv] = useState("");
  const [nomCarte, setNomCarte] = useState("");
  const [enregistrer, setEnregistrer] = useState(false);

  return (
    <div
      role="group"
      aria-label="Informations de carte bancaire (simulées)"
      className="flex flex-col gap-4"
    >
      {/* Numéro de carte — sans `name`, jamais soumis */}
      <div className="flex flex-col gap-1.5">
        <label className="text-petit font-medium text-encre">
          Numéro de carte
        </label>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="1234 5678 9012 3456"
          maxLength={19}
          value={numero}
          onChange={(e) => setNumero(e.target.value.replace(/[^\d\s]/g, ""))}
          className={classesSaisie}
          aria-label="Numéro de carte (simulé, jamais envoyé)"
        />
      </div>

      {/* Date d'expiration + CVV */}
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-petit font-medium text-encre">
            Date d&apos;expiration
          </label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="MM/AA"
            maxLength={5}
            value={expiration}
            onChange={(e) => setExpiration(e.target.value)}
            className={classesSaisie}
            aria-label="Date d'expiration (simulée, jamais envoyée)"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-petit font-medium text-encre">
            Code de sécurité
          </label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="123"
            maxLength={4}
            value={cvv}
            onChange={(e) => setCvv(e.target.value.replace(/\D/g, ""))}
            className={classesSaisie}
            aria-label="Code de sécurité (simulé, jamais envoyé)"
          />
        </div>
      </div>

      {/* Nom sur la carte */}
      <div className="flex flex-col gap-1.5">
        <label className="text-petit font-medium text-encre">
          Nom sur la carte
        </label>
        <input
          type="text"
          autoComplete="off"
          placeholder="Nadia Benali"
          value={nomCarte}
          onChange={(e) => setNomCarte(e.target.value)}
          className={classesSaisie}
          aria-label="Nom sur la carte (simulé, jamais envoyé)"
        />
      </div>

      {/* Case à cocher enregistrement */}
      <label className="flex cursor-pointer items-center gap-3 text-corps text-encre">
        <input
          type="checkbox"
          checked={enregistrer}
          onChange={(e) => setEnregistrer(e.target.checked)}
          className="size-4 accent-encre"
        />
        Enregistrer cette carte pour mes prochains achats
      </label>
    </div>
  );
}

/** e-DINAR — instructions de paiement La Poste tunisienne. */
function FormulaireEDinar() {
  return (
    <div
      role="group"
      aria-label="Paiement e-DINAR"
      className="rounded-xl border border-bordure p-6"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-secondaire" strokeWidth={1.5} />
        <div>
          <p className="text-corps font-medium text-encre">e-DINAR — La Poste tunisienne</p>
          <p className="mt-2 text-petit text-secondaire">
            Connectez-vous à votre espace e-DINAR sur le site de La Poste tunisienne, puis
            confirmez le paiement simulé. Aucun identifiant e-DINAR n&apos;est requis pour
            la démo.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Flouci — code QR simulé. */
function FormulaireFlouci() {
  return (
    <div
      role="group"
      aria-label="Paiement Flouci"
      className="rounded-xl border border-bordure p-6"
    >
      <p className="text-corps font-medium text-encre">Flouci — Application mobile</p>
      <p className="mt-2 text-petit text-secondaire">
        Scannez ce code QR avec l&apos;application Flouci pour confirmer le paiement simulé.
      </p>
      {/* Code QR de démonstration — aucune transaction réelle */}
      <div
        aria-label="Code QR de démonstration (aucun paiement réel)"
        className="mt-4 flex size-32 items-center justify-center rounded-lg border border-bordure bg-surface text-petit text-secondaire"
      >
        QR démo
      </div>
    </div>
  );
}

/** PayPal — instructions. */
function FormulairePayPal() {
  return (
    <div
      role="group"
      aria-label="Paiement PayPal"
      className="rounded-xl border border-bordure p-6"
    >
      <div className="flex items-start gap-3">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-secondaire" strokeWidth={1.5} />
        <div>
          <p className="text-corps font-medium text-encre">PayPal — Compte PayPal</p>
          <p className="mt-2 text-petit text-secondaire">
            Vous serez redirigé vers PayPal pour confirmer le paiement simulé. Aucun compte
            PayPal réel n&apos;est débité pour la démo.
          </p>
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
      <dd className="text-right text-corps text-encre">{valeur}</dd>
    </div>
  );
}

/** Squelette de chargement (blocs gris). */
function Squelette() {
  return (
    <div
      role="status"
      aria-label="Chargement du paiement"
      className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16"
    >
      <div className="h-4 w-32 rounded bg-surface" />
      <div className="mt-5 h-10 w-1/4 rounded bg-surface" />
      <div className="mt-4 h-12 w-full rounded-lg bg-surface" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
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
