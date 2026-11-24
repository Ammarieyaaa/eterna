"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";

export type Retrait = {
  id: string;
  sequence_id: string;
  sequence_titre: string | null;
  qui: "personne" | "proche" | "mandataire" | string;
  moment: string | null;
  message: string;
  a_piece_identite: boolean;
  statut: "a_decider" | "retiree" | "retablie" | string;
  cree_le: string;
  licences_suspendues: number;
};

export type SignalementAdmin = {
  id: string;
  sequence_id: string;
  sequence_titre: string | null;
  type: "sous_titres" | "usage_non_autorise" | "autre" | string;
  message: string;
  statut: "ouvert" | "traite" | "rejete" | string;
  cree_le: string;
};

type Element = { genre: "retrait"; r: Retrait } | { genre: "signalement"; s: SignalementAdmin };
type Filtre = "a_traiter" | "retraits" | "sous_titres" | "usages" | "traites";

const FILTRES: readonly Filtre[] = ["a_traiter", "retraits", "sous_titres", "usages", "traites"];

/** Qui demande le retrait, et le type d'un signalement : clés des traductions. */
const QUI = ["personne", "proche", "mandataire"] as const;
const TYPES = ["sous_titres", "usage_non_autorise", "autre"] as const;

/** Textes partagés : type de signalement, auteur de la demande, date. */
function useTextes() {
  const t = useTranslations("admin_signalements");
  const f = useFormats();
  return {
    t,
    type: (type: string) => ((TYPES as readonly string[]).includes(type) ? t(`types.${type as (typeof TYPES)[number]}`) : t("signalement")),
    demande: (qui: string) => ((QUI as readonly string[]).includes(qui) ? t(`qui.${qui as (typeof QUI)[number]}`) : t("qui.inconnu")),
    quand: (iso: string) => f.date(iso, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
  };
}

/** Filtre appliqué à la liste complète (`tout=true`). Les retraits d'abord : ils sont urgents. */
export function filtrer(elements: Element[], filtre: Filtre): Element[] {
  const enAttente = (e: Element) => (e.genre === "retrait" ? e.r.statut === "a_decider" : e.s.statut === "ouvert");
  const garde = elements.filter((e) => {
    if (filtre === "a_traiter") return enAttente(e);
    if (filtre === "traites") return !enAttente(e);
    if (filtre === "retraits") return e.genre === "retrait";
    if (filtre === "sous_titres") return e.genre === "signalement" && e.s.type === "sous_titres";
    return e.genre === "signalement" && e.s.type === "usage_non_autorise";
  });
  return garde.sort((a, b) => Number(b.genre === "retrait") - Number(a.genre === "retrait"));
}

type Etat = { etat: "chargement" } | { etat: "pret"; elements: Element[] } | { etat: "erreur"; message: string };

/** D4 · Les demandes de retrait (urgentes, déjà bloquées) et les signalements ; chaque décision va au journal. */
export function PageSignalementsClient() {
  const { t, type, quand } = useTextes();
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [filtre, setFiltre] = useState<Filtre>("a_traiter");
  const [choisi, setChoisi] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const recharger = useCallback(() => setEssai((n) => n + 1), []);

  useEffect(() => {
    let annule = false;
    api
      .lire<{ retraits: Retrait[]; signalements: SignalementAdmin[] }>("/admin/signalements?tout=true")
      .then(({ retraits, signalements }) => {
        if (annule) return;
        const elements: Element[] = [
          ...retraits.map((r) => ({ genre: "retrait" as const, r })),
          ...signalements.map((s) => ({ genre: "signalement" as const, s })),
        ];
        setEtat({ etat: "pret", elements });
      })
      .catch((e: unknown) => {
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur_chargement") });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` ne change pas pendant le chargement
  }, [essai]);

  const visibles = etat.etat === "pret" ? filtrer(etat.elements, filtre) : [];
  const idDe = (e: Element) => (e.genre === "retrait" ? e.r.id : e.s.id);
  const actif = visibles.find((e) => idDe(e) === choisi) ?? visibles[0];
  const aTraiter = etat.etat === "pret" ? filtrer(etat.elements, "a_traiter").length : 0;

  return (
    <div className="mx-auto max-w-[1100px]">
      <h1 className="text-h1 font-semibold">{t("titre")}</h1>
      <p className="mt-2 text-corps-large text-secondaire">{t("intro")}</p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={t("filtrer")}>
        {FILTRES.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filtre === f}
            onClick={() => setFiltre(f)}
            className={cx(
              "h-10 rounded-full px-4 text-petit font-medium",
              filtre === f ? "bg-encre text-inverse" : "bg-surface text-encre hover:bg-sureleve",
            )}
          >
            {t(`filtres.${f}`)}
            {f === "a_traiter" && etat.etat === "pret" ? ` (${aTraiter})` : ""}
          </button>
        ))}
      </div>

      {etat.etat === "chargement" && <div role="status" aria-label={t("chargement")} className="mt-6 h-64 rounded-xl bg-surface" />}
      {etat.etat === "erreur" && <EtatEcran etat="erreur" message={etat.message} reessayer={recharger} className="mt-6" />}
      {etat.etat === "pret" &&
        (visibles.length === 0 ? (
          <EtatEcran etat="vide" className="mt-6" message={filtre === "a_traiter" ? t("vide_a_traiter") : t("vide")} />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px]">
            <table className="w-full self-start text-start">
              <thead>
                <tr className="font-narrow text-meta text-secondaire">
                  <th scope="col" className="px-2 py-2 font-normal">{t("colonnes.signalement")}</th>
                  <th scope="col" className="px-2 py-2 font-normal">{t("colonnes.recu")}</th>
                  <th scope="col" className="px-2 py-2 font-normal">{t("colonnes.statut")}</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((e) => {
                  const id = idDe(e);
                  const titre = e.genre === "retrait" ? t("demande_retrait") : type(e.s.type);
                  const sequence = e.genre === "retrait" ? e.r.sequence_titre : e.s.sequence_titre;
                  const cree = e.genre === "retrait" ? e.r.cree_le : e.s.cree_le;
                  return (
                    <tr key={id} className={cx("border-t border-bordure", actif && idDe(actif) === id && "bg-surface")}>
                      <td className="px-2 py-3">
                        <button type="button" onClick={() => setChoisi(id)} className="text-start text-corps font-medium hover:underline">
                          {titre}
                        </button>
                        <p className="font-narrow text-meta text-secondaire">{sequence ?? t("sans_titre")}</p>
                      </td>
                      <td className="px-2 py-3 text-corps">{quand(cree)}</td>
                      <td className="px-2 py-3">
                        <StatutElement element={e} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {actif &&
              (actif.genre === "retrait" ? (
                <ExamenRetrait key={actif.r.id} retrait={actif.r} apresDecision={recharger} />
              ) : (
                <ExamenSignalement key={actif.s.id} signalement={actif.s} apresDecision={recharger} />
              ))}
          </div>
        ))}
    </div>
  );
}

function StatutElement({ element: e }: { element: Element }) {
  const t = useTranslations("admin_signalements.statuts");
  if (e.genre === "retrait") {
    if (e.r.statut === "a_decider") return <Badge etat="bloque">{t("urgent")}</Badge>;
    return <Badge etat="neutre">{e.r.statut === "retiree" ? t("retiree") : t("retablie")}</Badge>;
  }
  if (e.s.statut === "ouvert") return <Badge etat="non-relu">{t("a_examiner")}</Badge>;
  return <Badge etat="neutre">{e.s.statut === "traite" ? t("traite") : t("rejete")}</Badge>;
}

/** Examen d'une demande de retrait : la séquence est déjà bloquée ; l'équipe retire ou rétablit. */
function ExamenRetrait({ retrait: r, apresDecision }: { retrait: Retrait; apresDecision: () => void }) {
  const { t, demande, quand } = useTextes();
  const [identite, setIdentite] = useState(false);
  const [sansAccord, setSansAccord] = useState(false);
  const [motif, setMotif] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const aDecider = r.statut === "a_decider";

  async function decider(decision: "retirer" | "retablir") {
    if (
      decision === "retirer" &&
      !window.confirm(
        t("confirmer_retrait", { titre: r.sequence_titre ?? t("cette_sequence"), n: r.licences_suspendues }),
      )
    )
      return;
    setEnvoi(true);
    setErreur(null);
    try {
      await api.creer(`/admin/retraits/${r.id}/decision`, { decision, motif: motif.trim() });
      apresDecision();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : t("decision_echec"));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section aria-labelledby="titre-retrait" className="self-start rounded-xl border border-bordure bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="titre-retrait" className="text-h3 font-semibold">
          {t("demande_retrait")}
        </h2>
        {aDecider && <Badge etat="bloque">{t("sequence_bloquee")}</Badge>}
      </div>
      <p className="mt-3 text-corps font-medium">{r.sequence_titre ?? t("sans_titre")}</p>
      <div className="mt-3 rounded-xl bg-surface p-4">
        <p className="text-petit text-secondaire">
          {t("demande_le", { qui: demande(r.qui), date: quand(r.cree_le) })}
          {r.moment ? ` · ${t("moment", { moment: r.moment })}` : ""}
        </p>
        <p dir="auto" className="mt-2 whitespace-pre-line font-parole text-parole-petite text-encre">
          {t("citation", { message: r.message })}
        </p>
      </div>
      <ol className="mt-4 flex flex-col gap-3">
        <Etape faite titre={t("etapes.bloquee")} detail={t("etapes.bloquee_detail", { date: quand(r.cree_le) })} />
        <Etape faite titre={t("etapes.suspendues")} detail={t("etapes.suspendues_detail", { n: r.licences_suspendues })} />
        <Etape faite titre={t("etapes.informe")} detail={t("etapes.informe_detail")} />
        <Etape
          faite={!aDecider}
          titre={t("etapes.decision")}
          detail={aDecider ? t("etapes.a_prendre") : r.statut === "retiree" ? t("etapes.retiree") : t("etapes.retablie")}
        />
      </ol>
      {aDecider && (
        <>
          <div className="mt-4 flex flex-col gap-2">
            <CaseACocher
              libelle={t("identite")}
              aide={r.a_piece_identite ? t("piece_jointe") : t("aucune_piece")}
              checked={identite}
              onChange={(e) => setIdentite(e.target.checked)}
            />
            <CaseACocher
              libelle={t("sans_accord")}
              checked={sansAccord}
              onChange={(e) => setSansAccord(e.target.checked)}
            />
          </div>
          <label htmlFor="motif-retrait" className="mt-4 block text-petit text-secondaire">
            {t("motif")}
          </label>
          <textarea
            id="motif-retrait"
            dir="auto"
            rows={2}
            maxLength={2000}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            className={cx(classesSaisie, "mt-1.5 h-auto py-2")}
          />
          {erreur && (
            <p role="alert" className="mt-3 text-petit text-erreur">
              {erreur}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Bouton variante="secondaire" disabled={envoi || !motif.trim()} onClick={() => decider("retablir")}>
              {t("retablir")}
            </Bouton>
            <Bouton className="flex-1" disabled={envoi || !motif.trim() || !identite || !sansAccord} onClick={() => decider("retirer")}>
              {t("retirer")}
            </Bouton>
          </div>
        </>
      )}
    </section>
  );
}

function Etape({ faite, titre, detail }: { faite: boolean; titre: string; detail: string }) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={cx(
          "mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full",
          faite ? "bg-encre text-inverse" : "border border-alerte text-alerte",
        )}
      >
        {faite ? <Check className="size-3.5" strokeWidth={2.5} /> : "…"}
      </span>
      <div>
        <p className="text-corps font-medium">{titre}</p>
        <p className={cx("text-petit", faite ? "text-secondaire" : "text-alerte")}>{detail}</p>
      </div>
    </li>
  );
}

function ExamenSignalement({ signalement: s, apresDecision }: { signalement: SignalementAdmin; apresDecision: () => void }) {
  const { t, type } = useTextes();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function decider(decision: "traite" | "rejete") {
    setEnvoi(true);
    setErreur(null);
    try {
      await api.creer(`/admin/signalements/${s.id}/decision`, { decision });
      apresDecision();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : t("decision_echec"));
    } finally {
      setEnvoi(false);
    }
  }
  return (
    <section aria-labelledby="titre-signalement" className="self-start rounded-xl border border-bordure bg-surface p-6">
      <h2 id="titre-signalement" className="text-h3 font-semibold">
        {type(s.type)}
      </h2>
      <p className="mt-2 text-corps font-medium">{s.sequence_titre ?? t("sans_titre")}</p>
      <p dir="auto" className="mt-3 rounded-xl bg-surface p-4 text-corps text-encre">
        {s.message}
      </p>
      <p className="mt-2 text-petit text-secondaire">{t("ne_bloque_pas")}</p>
      {erreur && (
        <p role="alert" className="mt-3 text-petit text-erreur">
          {erreur}
        </p>
      )}
      {s.statut === "ouvert" && (
        <div className="mt-4 flex gap-3">
          <Bouton variante="secondaire" disabled={envoi} onClick={() => decider("rejete")}>
            {t("rejeter")}
          </Bouton>
          <Bouton className="flex-1" disabled={envoi} onClick={() => decider("traite")}>
            {t("marquer_traite")}
          </Bouton>
        </div>
      )}
    </section>
  );
}
