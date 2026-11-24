"use client";

import { Check, Clock, Download, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useTextesLicence, type DemandeEducation } from "@/lib/licences";

type Etat =
  | { statut: "chargement" }
  | { statut: "pret"; demande: DemandeEducation }
  | { statut: "erreur"; message: string };

/** B9 · Demande éducation envoyée (maquette docs/maquettes/B9.jpg). */
export function PageDemandeClient({ demandeId }: { demandeId: string }) {
  const t = useTranslations("demande_education");
  const [etat, setEtat] = useState<Etat>({ statut: "chargement" });
  const [essai, setEssai] = useState(0);

  const charger = useCallback(
    (silencieux = false) => {
      let annule = false;
      if (!silencieux) {
        setEtat({ statut: "chargement" });
      }
      api
        .lire<DemandeEducation>(`/licences/education/${demandeId}`)
        .then((demande) => {
          if (!annule) setEtat({ statut: "pret", demande });
        })
        .catch((e: unknown) => {
          if (annule) return;
          const message =
            e instanceof ErreurApi && (e.code === "introuvable" || e.code === "interdit")
              ? t("introuvable")
              : e instanceof Error
                ? e.message
                : t("chargement_echoue");
          setEtat({ statut: "erreur", message });
        });
      return () => {
        annule = true;
      };
    },
    [demandeId, t],
  );

  useEffect(() => {
    const annuler = charger();
    return () => {
      annuler();
    };
  }, [charger, essai]);

  // Rafraîchir le statut au retour sur la page (critère 4)
  useEffect(() => {
    function rafraichir() {
      if (document.visibilityState === "visible") {
        charger(true);
      }
    }
    document.addEventListener("visibilitychange", rafraichir);
    window.addEventListener("focus", rafraichir);
    return () => {
      document.removeEventListener("visibilitychange", rafraichir);
      window.removeEventListener("focus", rafraichir);
    };
  }, [charger]);

  return (
    <div className="mx-auto max-w-[640px] px-6 pt-16 pb-28">
      {etat.statut === "chargement" && <SqueletteDemande />}
      {etat.statut === "erreur" && (
        <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />
      )}
      {etat.statut === "pret" && <ContenuDemande demande={etat.demande} />}
    </div>
  );
}

export function SqueletteDemande() {
  const t = useTranslations("demande_education");
  return (
    <div role="status" aria-label={t("chargement")} className="animate-pulse space-y-6">
      <div className="size-14 rounded-full bg-surface" />
      <div className="h-10 w-3/4 rounded-lg bg-surface" />
      <div className="h-6 w-full max-w-md rounded-lg bg-surface" />
      <div className="h-44 w-full rounded-2xl bg-surface" />
      <div className="h-48 w-full rounded-2xl bg-surface" />
      <div className="flex gap-4">
        <div className="h-12 w-40 rounded-full bg-surface" />
        <div className="h-12 w-48 rounded-full bg-surface" />
      </div>
    </div>
  );
}

function ContenuDemande({ demande }: { demande: DemandeEducation }) {
  const t = useTranslations("demande_education");
  const textes = useTextesLicence();
  const estAcceptee = demande.decision === "acceptee";
  const estRefusee = demande.decision === "refusee";
  const estEnAttente = !estAcceptee && !estRefusee;

  return (
    <div>
      {/* Icône en tête */}
      <span
        aria-hidden="true"
        className={cx(
          "inline-flex size-14 items-center justify-center rounded-full bg-surface",
          estAcceptee ? "text-succes" : estRefusee ? "text-erreur" : "text-alerte",
        )}
      >
        {estAcceptee ? (
          <Check className="size-6" strokeWidth={2.25} />
        ) : estRefusee ? (
          <X className="size-6" strokeWidth={2.25} />
        ) : (
          <Clock className="size-6" strokeWidth={2} />
        )}
      </span>

      {/* Titre et phrase d'explication */}
      <h1 className="mt-6 text-h1 font-semibold text-encre">
        {estAcceptee ? t("titre_acceptee") : estRefusee ? t("titre_refusee") : t("titre_envoyee")}
      </h1>

      <p className="mt-4 text-corps-large text-secondaire">
        {estAcceptee ? t("texte_acceptee") : estRefusee ? t("texte_refusee") : t("texte_envoyee")}
      </p>

      {/* Action de téléchargement une fois acceptée */}
      {estAcceptee && (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            href={demande.licence_id ? `/licences/${demande.licence_id}/telechargement` : `/sequences/${demande.sequence_id}`}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 text-corps font-medium text-sur-accent hover:opacity-90 transition"
          >
            <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("telecharger_video")}
          </Link>
        </div>
      )}

      {/* Suivi en 3 étapes */}
      <div className="mt-8 rounded-2xl border border-bordure bg-fond divide-y divide-bordure">
        {/* Étape 1 : Demande envoyée */}
        <div className="flex items-start gap-4 p-5">
          <span
            aria-hidden="true"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-encre text-inverse text-petit font-medium"
          >
            <Check className="size-4" strokeWidth={2.5} />
          </span>
          <div className="flex-1">
            <p className="text-corps font-medium text-encre">{t("titre_envoyee")}</p>
            <p className="mt-0.5 text-petit text-secondaire">{textes.dateHeure(demande.cree_le)}</p>
          </div>
        </div>

        {/* Étape 2 : Vérification du justificatif */}
        <div className="flex items-start gap-4 p-5">
          <span
            aria-hidden="true"
            className={cx(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-petit font-semibold",
              estAcceptee
                ? "bg-encre text-inverse"
                : estRefusee
                  ? "border-2 border-erreur text-erreur"
                  : "border-2 border-alerte text-alerte",
            )}
          >
            {estAcceptee ? <Check className="size-4" strokeWidth={2.5} /> : "2"}
          </span>
          <div className="flex-1">
            <p className="text-corps font-medium text-encre">{t("verification")}</p>
            <p
              className={cx(
                "mt-0.5 text-petit font-medium",
                estAcceptee ? "text-succes" : estRefusee ? "text-erreur" : "text-alerte",
              )}
            >
              {estAcceptee ? t("valide") : estRefusee ? t("non_valide") : t("en_cours")}
            </p>
          </div>
        </div>

        {/* Étape 3 : Réponse par e-mail */}
        <div className="flex items-start gap-4 p-5">
          <span
            aria-hidden="true"
            className={cx(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-full text-petit font-medium",
              estEnAttente
                ? "border border-bordure-forte text-secondaire"
                : "bg-encre text-inverse",
            )}
          >
            {estEnAttente ? "3" : <Check className="size-4" strokeWidth={2.5} />}
          </span>
          <div className="flex-1">
            <p className="text-corps font-medium text-encre">{t("reponse")}</p>
            <p className={cx("mt-0.5 text-petit", "text-secondaire")}>
              {estEnAttente ? t("a_venir") : t("reponse_affichee")}
            </p>
          </div>
        </div>
      </div>

      {/* Récapitulatif et statut */}
      <div className="mt-6 rounded-2xl bg-surface p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <span className="text-petit text-secondaire">{t("sequence")}</span>
          <span className="text-corps font-medium text-encre text-end">
            {demande.sequence_titre ?? t("sequence")}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-petit text-secondaire">{t("usage")}</span>
          <span className="text-corps font-medium text-encre text-end">{textes.libelle("education")}</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-petit text-secondaire">{t("justificatif")}</span>
          <span className="text-corps font-medium text-encre text-end">
            {demande.nom_justificatif ?? t("justificatif_fourni")}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-petit text-secondaire">{t("statut")}</span>
          <span className="inline-flex items-center gap-2 text-corps font-medium">
            <span
              aria-hidden="true"
              className={cx(
                "size-2 rounded-full",
                estAcceptee ? "bg-succes" : estRefusee ? "bg-erreur" : "bg-secondaire",
              )}
            />
            <span className={estAcceptee ? "text-succes" : estRefusee ? "text-erreur" : "text-secondaire"}>
              {estAcceptee ? t("acceptee") : estRefusee ? t("refusee") : t("en_attente")}
            </span>
          </span>
        </div>

        {/* Motif en cas de refus */}
        {estRefusee && demande.motif_refus && (
          <div className="mt-2 rounded-xl border border-erreur/20 bg-fond p-4 text-petit text-encre">
            <p className="font-medium text-erreur">{t("motif_refus")}</p>
            <p className="mt-1 text-secondaire">{demande.motif_refus}</p>
          </div>
        )}
      </div>

      {/* Boutons d'action */}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          href="/mon-espace?onglet=demandes"
          className="inline-flex h-12 items-center justify-center rounded-full bg-accent px-6 text-corps font-medium text-sur-accent hover:opacity-90 transition"
        >
          {t("voir_demandes")}
        </Link>
        <Link
          href="/recherche"
          className="inline-flex h-12 items-center justify-center rounded-full border border-bordure-forte bg-fond px-6 text-corps font-medium text-encre hover:bg-surface transition"
        >
          {t("retour_recherche")}
        </Link>
      </div>
    </div>
  );
}
