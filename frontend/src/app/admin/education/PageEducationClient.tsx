"use client";

import { FileText } from "lucide-react";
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
import { STATUTS_EDUCATION } from "@/lib/licences";

export type Decision = "en_attente" | "acceptee" | "refusee";

export type DemandeAdmin = {
  id: string;
  sequence_id: string;
  sequence_titre: string | null;
  createur: string | null;
  courriel: string | null;
  etablissement: string;
  statut_personne: string;
  projet: string;
  decision: Decision;
  motif_refus: string | null;
  cree_le: string;
  decide_le: string | null;
  a_justificatif: boolean;
  justificatif?: string | null;
};

const ONGLETS: readonly Decision[] = ["en_attente", "acceptee", "refusee"];

/** Vérifications à faire avant d'accepter (toutes cochées pour pouvoir accepter) : clés des traductions. */
export const VERIFICATIONS = ["nom", "date", "etablissement"] as const;

/** Aujourd'hui : « 14 h 32 » ; sinon « 18 nov. ». */
function useHeure() {
  const t = useTranslations("admin_education");
  const f = useFormats();
  return (iso: string): string => {
    const d = new Date(iso);
    if (new Date().toDateString() !== d.toDateString()) return f.date(d, { day: "numeric", month: "short" });
    return t("heure", { heures: String(d.getHours()).padStart(2, "0"), minutes: String(d.getMinutes()).padStart(2, "0") });
  };
}

/** Statut du demandeur, enregistré en français, affiché dans la langue du site. */
function useStatutPersonne() {
  const t = useTranslations("licence");
  return (valeur: string): string => {
    const statut = STATUTS_EDUCATION.find((s) => s.valeur === valeur);
    return statut ? t(`statuts.${statut.cle}`) : valeur;
  };
}

type Liste = { etat: "chargement" } | { etat: "pret"; demandes: DemandeAdmin[] } | { etat: "erreur"; message: string };

/** D2 · L'équipe examine chaque justificatif, puis accepte (licence gratuite) ou refuse avec une raison. */
export function PageEducationClient() {
  const t = useTranslations("admin_education");
  const heure = useHeure();
  const [onglet, setOnglet] = useState<Decision>("en_attente");
  const [liste, setListe] = useState<Liste>({ etat: "chargement" });
  const [choisie, setChoisie] = useState<string | null>(null);
  const [essai, setEssai] = useState(0);
  const recharger = useCallback(() => setEssai((n) => n + 1), []);

  useEffect(() => {
    let annule = false;
    setListe({ etat: "chargement" });
    api
      .lire<DemandeAdmin[]>(`/admin/education?decision=${onglet}`)
      .then((demandes) => {
        if (annule) return;
        setListe({ etat: "pret", demandes });
        setChoisie((c) => (c && demandes.some((d) => d.id === c) ? c : (demandes[0]?.id ?? null)));
      })
      .catch((e: unknown) => {
        if (!annule) setListe({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur_chargement") });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` ne change pas pendant le chargement
  }, [onglet, essai]);

  return (
    <div className="mx-auto max-w-[1100px]">
      <h1 className="text-h1 font-semibold">{t("titre")}</h1>
      <p className="mt-2 text-corps-large text-secondaire">{t("intro")}</p>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label={t("filtrer")}>
        {ONGLETS.map((o) => (
          <button
            key={o}
            type="button"
            aria-pressed={onglet === o}
            onClick={() => setOnglet(o)}
            className={cx(
              "h-10 rounded-full px-4 text-petit font-medium",
              onglet === o ? "bg-encre text-inverse" : "bg-surface text-encre hover:bg-sureleve",
            )}
          >
            {t(`onglets.${o}`)}
            {onglet === o && liste.etat === "pret" ? ` (${liste.demandes.length})` : ""}
          </button>
        ))}
      </div>

      {liste.etat === "chargement" && (
        <div role="status" aria-label={t("chargement")} className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px]">
          <div className="h-64 rounded-xl bg-surface" />
          <div className="h-64 rounded-xl bg-surface" />
        </div>
      )}
      {liste.etat === "erreur" && <EtatEcran etat="erreur" message={liste.message} reessayer={recharger} className="mt-6" />}
      {liste.etat === "pret" &&
        (liste.demandes.length === 0 ? (
          <EtatEcran
            etat="vide"
            className="mt-6"
            message={onglet === "en_attente" ? t("vide_attente") : t("vide")}
          />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px]">
            <table className="w-full self-start text-start">
              <thead>
                <tr className="font-narrow text-meta text-secondaire">
                  <th scope="col" className="px-2 py-2 font-normal">{t("colonnes.demandeur")}</th>
                  <th scope="col" className="px-2 py-2 font-normal">{t("colonnes.sequence")}</th>
                  <th scope="col" className="px-2 py-2 font-normal">{t("colonnes.envoyee")}</th>
                </tr>
              </thead>
              <tbody>
                {liste.demandes.map((d) => (
                  <tr key={d.id} className={cx("border-t border-bordure", choisie === d.id && "bg-surface")}>
                    <td className="px-2 py-3">
                      <button
                        type="button"
                        onClick={() => setChoisie(d.id)}
                        aria-pressed={choisie === d.id}
                        className="text-start text-corps font-medium text-encre hover:underline"
                      >
                        {d.createur ?? t("demandeur")}
                      </button>
                      <p className="font-narrow text-meta text-secondaire">{d.etablissement}</p>
                    </td>
                    <td className="px-2 py-3 text-corps">{d.sequence_titre ?? t("sans_titre")}</td>
                    <td className="px-2 py-3 text-corps">{heure(d.cree_le)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {choisie && <Examen key={choisie} demandeId={choisie} apresDecision={recharger} />}
          </div>
        ))}
    </div>
  );
}

/** Panneau d'examen d'une demande : justificatif, vérifications, raison, décision. */
function Examen({ demandeId, apresDecision }: { demandeId: string; apresDecision: () => void }) {
  const t = useTranslations("admin_education");
  const f = useFormats();
  const statutPersonne = useStatutPersonne();
  const [demande, setDemande] = useState<DemandeAdmin | null>(null);
  const [erreurChargement, setErreurChargement] = useState<string | null>(null);
  const [coches, setCoches] = useState<boolean[]>(VERIFICATIONS.map(() => false));
  const [raison, setRaison] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api
      .lire<DemandeAdmin>(`/admin/education/${demandeId}`)
      .then(setDemande)
      .catch((e: unknown) => setErreurChargement(e instanceof Error ? e.message : t("erreur_chargement")));
  }, [demandeId, t]);

  if (erreurChargement) return <EtatEcran etat="erreur" message={erreurChargement} reessayer={apresDecision} />;
  if (!demande) return <div role="status" aria-label={t("chargement_demande")} className="h-64 rounded-xl bg-surface" />;

  const aExaminer = demande.decision === "en_attente";
  const toutCoche = coches.every(Boolean);

  async function decider(decision: "accepter" | "refuser") {
    setEnvoi(true);
    setErreur(null);
    try {
      await api.creer(`/admin/education/${demandeId}/decision`, {
        decision,
        ...(decision === "refuser" ? { motif: raison.trim() } : {}),
      });
      apresDecision();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : t("decision_echec"));
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section aria-labelledby="titre-examen" className="self-start rounded-xl border border-bordure bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="titre-examen" className="text-h3 font-semibold">
            {demande.createur ?? t("demandeur")}
          </h2>
          <p className="text-petit text-secondaire">{f.liste([statutPersonne(demande.statut_personne), demande.etablissement])}</p>
        </div>
        {demande.decision === "acceptee" ? (
          <Badge etat="valide">{t("badges.acceptee")}</Badge>
        ) : demande.decision === "refusee" ? (
          <Badge etat="bloque">{t("badges.refusee")}</Badge>
        ) : (
          <Badge etat="non-relu">{t("onglets.en_attente")}</Badge>
        )}
      </div>
      <dl className="mt-4">
        {[
          [t("examen.sequence"), demande.sequence_titre ?? t("examen.sequence_retiree"), "auto"],
          [t("examen.projet"), demande.projet, "auto"],
          [t("examen.envoyee"), f.date(demande.cree_le, { dateStyle: "medium", timeStyle: "short" }), undefined],
          [t("examen.compte"), demande.courriel ?? t("examen.compte_supprime"), demande.courriel ? "ltr" : undefined],
        ].map(([terme, valeur, sens]) => (
          <div key={terme} className="flex justify-between gap-4 py-1.5">
            <dt className="text-corps text-secondaire">{terme}</dt>
            <dd dir={sens as "auto" | "ltr" | undefined} className="text-end text-corps text-encre">
              {valeur}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex items-center gap-4 rounded-xl bg-surface p-4">
        <FileText aria-hidden="true" className="size-8 shrink-0 text-secondaire" strokeWidth={1.25} />
        {demande.justificatif ? (
          <div>
            <p className="text-corps text-encre">{t("justificatif")}</p>
            <a href={demande.justificatif} target="_blank" rel="noreferrer" className="text-petit text-encre underline">
              {t("ouvrir")}
            </a>
            <p className="text-legende text-secondaire">{t("lien_court")}</p>
          </div>
        ) : (
          <p className="text-petit text-secondaire">{t("aucun_justificatif")}</p>
        )}
      </div>

      {aExaminer ? (
        <>
          <h3 className="mt-5 text-corps font-medium">{t("avant_decider")}</h3>
          <div className="mt-2 flex flex-col gap-2">
            {VERIFICATIONS.map((v, i) => (
              <CaseACocher
                key={v}
                libelle={t(`verifications.${v}`)}
                checked={coches[i]}
                onChange={(e) => setCoches((c) => c.map((x, j) => (j === i ? e.target.checked : x)))}
              />
            ))}
          </div>
          <label htmlFor="raison-refus" className="mt-4 block text-petit text-secondaire">
            {t("raison_refus")}
          </label>
          <textarea
            id="raison-refus"
            dir="auto"
            rows={2}
            value={raison}
            maxLength={2000}
            onChange={(e) => setRaison(e.target.value)}
            className={cx(classesSaisie, "mt-1.5 h-auto py-2")}
          />
          {erreur && (
            <p role="alert" className="mt-3 text-petit text-erreur">
              {erreur}
            </p>
          )}
          <div className="mt-4 flex gap-3">
            <Bouton variante="secondaire" disabled={envoi || !raison.trim()} onClick={() => decider("refuser")}>
              {t("refuser")}
            </Bouton>
            <Bouton className="flex-1" disabled={envoi || !toutCoche} onClick={() => decider("accepter")}>
              {t("accepter")}
            </Bouton>
          </div>
          {!toutCoche && <p className="mt-2 text-legende text-secondaire">{t("cochez")}</p>}
        </>
      ) : (
        demande.motif_refus && (
          <p className="mt-4 text-petit text-secondaire">{t("raison_du_refus", { motif: demande.motif_refus })}</p>
        )
      )}
    </section>
  );
}
