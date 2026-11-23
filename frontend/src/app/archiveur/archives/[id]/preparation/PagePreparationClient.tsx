"use client";

import { Check, CircleAlert, Clock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/Badge";
import { Bouton, LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { separerMessage } from "@/lib/messages";

/** Rafraîchissement de la préparation, arrêté dès que plus rien ne tourne. */
export const INTERVALLE_MS = 3000;

/** Première étape de vérification : C5 · séquences. */
export function urlVerification(archiveId: string): string {
  return `/archiveur/archives/${archiveId}/verifier/sequences`;
}

export type EtapePreparation = {
  etape: string;
  libelle: string;
  statut: "en_attente" | "en_cours" | "terminee" | "echouee" | string;
  progression: number;
  message: string | null;
};

export type Preparation = {
  archive_id: string;
  statut_archive: string;
  progression: number;
  etapes: EtapePreparation[];
};

type Archive = { id: string; titre: string };

type Etat =
  | { etat: "chargement" }
  | { etat: "pret"; archive: Archive; preparation: Preparation }
  | { etat: "erreur"; message: string };

/** Ce que fait chaque étape, en une phrase, tant qu'elle n'a pas laissé son propre message. */
const EXPLICATIONS: Record<string, string> = {
  verification: "Votre fichier est gardé tel quel.",
  audio: "Le son est extrait pour la transcription.",
  restauration: "Une version restaurée à part ; l'original ne change pas.",
  transcription: "Le texte de ce qui est dit, avec les timecodes.",
  decoupage: "La vidéo est découpée en séquences de 20 s à 5 min.",
  sous_titres: "Traduits sur nos serveurs, à relire par vous.",
  titres: "Une proposition par séquence.",
  prix: "D'après la durée, la rareté et des séquences proches.",
  indexation: "Pour que les créateurs retrouvent vos séquences.",
};

/** Plus rien ne tourne : préparation finie, ou une étape en erreur. */
export function preparationArretee(p: Preparation): boolean {
  return p.statut_archive !== "en_preparation" || p.etapes.some((e) => e.statut === "echouee");
}

/** C4 · Suivi de la préparation : une ligne par étape choisie au dépôt (règle 8). */
export function PagePreparationClient({ archiveId }: { archiveId: string }) {
  const t = useTranslations("preparation");
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [relance, setRelance] = useState<{ occupe: boolean; erreur: string | null }>({ occupe: false, erreur: null });

  async function relancer() {
    setRelance({ occupe: true, erreur: null });
    try {
      await api.creer(`/archives/${archiveId}/relancer`);
      setRelance({ occupe: false, erreur: null });
      setEssai((n) => n + 1);
    } catch (e) {
      const detail = (e as { details?: { detail?: unknown } }).details?.detail;
      setRelance({ occupe: false, erreur: typeof detail === "string" ? detail : "La relance a échoué. Réessayez dans un instant." });
    }
  }

  useEffect(() => {
    let annule = false;
    let minuteur: number | undefined;
    let archive: Archive | null = null;

    async function charger() {
      try {
        archive ??= await api.lire<Archive>(`/archives/${archiveId}`);
        const preparation = await api.lire<Preparation>(`/archives/${archiveId}/preparation`);
        if (annule) return;
        setEtat({ etat: "pret", archive, preparation });
        if (!preparationArretee(preparation)) minuteur = window.setTimeout(charger, INTERVALLE_MS);
      } catch (e) {
        if (annule) return;
        setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      }
    }

    setEtat({ etat: "chargement" });
    void charger();
    return () => {
      annule = true;
      window.clearTimeout(minuteur);
    };
  }, [archiveId, essai]);

  if (etat.etat === "chargement") return <Squelette />;
  if (etat.etat === "erreur") {
    return (
      <div className="mx-auto max-w-[1100px]">
        <FilAriane />
        <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} className="mt-6" />
      </div>
    );
  }

  const { archive, preparation } = etat;
  const prete = preparation.statut_archive !== "en_preparation";
  const enErreur = preparation.etapes.some((e) => e.statut === "echouee");

  return (
    <div className="mx-auto max-w-[1100px]">
      <FilAriane />
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <h1 className="text-h1 font-semibold">{archive.titre}</h1>
        {prete ? (
          <Badge etat="non-relu">{t("a_verifier")}</Badge>
        ) : enErreur ? (
          <Badge etat="bloque">{t("interrompue")}</Badge>
        ) : (
          <Badge etat="en-traitement">{t("en_preparation")}</Badge>
        )}
      </div>
      <p className="mt-6 text-corps-large text-secondaire">
        {prete
          ? t("aide_prete")
          : enErreur
            ? t("aide_erreur")
            : t("aide_en_cours")}
      </p>

      {preparation.etapes.length === 0 ? (
        <EtatEcran etat="vide" message="Aucune étape n'a été demandée pour cette archive." className="mt-8" />
      ) : (
        <ol className="mt-8 rounded-xl border border-bordure bg-surface px-6" aria-label="Étapes de la préparation">
          {preparation.etapes.map((e) => (
            <LigneEtape key={e.etape} etape={e} />
          ))}
        </ol>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        {prete ? (
          <LienBouton href={urlVerification(archive.id)}>{t("commencer_verification")}</LienBouton>
        ) : (
          <>
            <button
              type="button"
              disabled
              aria-describedby="aide-verification"
              className="inline-flex h-12 items-center rounded-full bg-encre px-6 text-corps font-medium text-inverse opacity-50"
            >
              {t("commencer_verification")}
            </button>
            <p id="aide-verification" className="text-petit text-secondaire">
              {t("aide_verification")}
            </p>
          </>
        )}
        {enErreur && (
          <Bouton variante="secondaire" onClick={relancer} disabled={relance.occupe}>
            {relance.occupe ? t("relance_en_cours") : t("relancer")}
          </Bouton>
        )}
      </div>
      {enErreur && (
        <p className="mt-3 text-petit text-secondaire">
          {t("aide_relance")}
        </p>
      )}
      {relance.erreur && (
        <p role="alert" className="mt-3 text-petit text-erreur">
          {relance.erreur}
        </p>
      )}
    </div>
  );
}

function LigneEtape({ etape: e }: { etape: EtapePreparation }) {
  const t = useTranslations("preparation");
  const termine = e.statut === "terminee";
  const enCours = e.statut === "en_cours";
  const echec = e.statut === "echouee";
  const { resume: explication, detail } = separerMessage(e.message ?? EXPLICATIONS[e.etape] ?? "");
  return (
    <li className="flex items-center gap-4 border-b border-bordure py-5 last:border-b-0">
      {termine ? (
        <Check aria-hidden="true" className="size-5 shrink-0 text-succes" strokeWidth={2} />
      ) : echec ? (
        <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-erreur" strokeWidth={1.75} />
      ) : (
        <Clock
          aria-hidden="true"
          className={cx("size-5 shrink-0", enCours ? "text-alerte" : "text-secondaire")}
          strokeWidth={1.75}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-corps font-medium text-encre">{e.libelle}</p>
        {explication && (
          <p className={cx("text-petit", echec ? "text-erreur" : "text-secondaire")}>{explication}</p>
        )}
        {/* Détail technique replié : utile à l'équipe, sans noyer l'archiveur. */}
        {detail && (
          <details className="mt-1 text-petit text-secondaire">
            <summary className="cursor-pointer rounded-sm hover:text-encre">Détail technique</summary>
            <p className="mt-1 font-narrow break-words">{detail}</p>
          </details>
        )}
      </div>
      <div className="w-[200px] shrink-0 text-right">
        {termine && <span className="text-petit font-medium text-succes">{t("etape_terminee")}</span>}
        {echec && <span className="text-petit font-medium text-erreur">{t("etape_erreur")}</span>}
        {e.statut === "en_attente" && <span className="text-petit text-secondaire">{t("etape_en_attente")}</span>}
        {enCours && (
          <div>
            {/* Une étape ne donne pas son avancement : pas de pourcentage figé à 0 %. */}
            <span className="text-petit font-medium text-alerte">En cours d&apos;exécution</span>
            <div
              role="progressbar"
              aria-label={e.libelle}
              aria-valuetext="En cours d'exécution"
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface"
            >
              <div className="h-full w-1/3 bg-encre motion-safe:animate-pulse" />
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function FilAriane() {
  const t = useTranslations("preparation");
  return (
    <nav aria-label="Fil d'Ariane">
      <Link href="/archiveur/archives" className="text-petit text-secondaire hover:text-encre hover:underline">
        {t("mes_archives")}
      </Link>
    </nav>
  );
}

function Squelette() {
  return (
    <div role="status" aria-label="Chargement de la préparation" className="mx-auto max-w-[1100px]">
      <div className="h-4 w-24 rounded bg-surface" />
      <div className="mt-5 h-10 w-1/2 rounded bg-surface" />
      <div className="mt-8 rounded-xl border border-bordure bg-surface px-6">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4 border-b border-bordure py-5 last:border-b-0">
            <div className="size-5 rounded-full bg-surface" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-1/3 rounded bg-surface" />
              <div className="h-3 w-1/2 rounded bg-surface" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
