"use client";

import { ApercuSequence } from "@/components/ApercuSequence";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import {
  ArchiveNonModifiable,
  CadreEtape,
  EtatVerificationEcran,
  useVerification,
} from "@/components/EtapeVerification";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { etapeSuivante, minutesSecondes, urlEtape, type SequenceAVerifier } from "@/lib/verification";
import { useFormats } from "@/lib/formats";
import { useMentions } from "@/lib/transparence";

/** C5 · L'IA a proposé un découpage : l'archiveur garde, fusionne, recoupe ou supprime, puis valide. */
export function PageSequencesClient({ archiveId }: { archiveId: string }) {
  const t = useTranslations("verifier_sequences");
  const mentions = useMentions();
  const router = useRouter();
  const { etat, recharger } = useVerification(archiveId);
  const [choisie, setChoisie] = useState<string | null>(null);
  const [recoupe, setRecoupe] = useState<{ id: string; valeur: string } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  if (etat.etat !== "pret") return <EtatVerificationEcran etat={etat} recharger={recharger} />;
  const { archive, verification, sequences } = etat.donnees;
  if (verification.statut_archive !== "a_verifier") return <ArchiveNonModifiable statut={verification.statut_archive} />;

  const debut = sequences[0]?.debut_s ?? 0;
  const fin = sequences.at(-1)?.fin_s ?? 1;
  const total = Math.max(1, fin - debut);

  async function agir(action: () => Promise<unknown>) {
    setOccupe(true);
    setErreur(null);
    try {
      await action();
      setRecoupe(null);
      recharger();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : t("echec_operation"));
    } finally {
      setOccupe(false);
    }
  }

  async function valider() {
    setOccupe(true);
    setErreur(null);
    try {
      await api.creer(`/archives/${archiveId}/verification`, { etapes: ["sequences"] });
      router.push(urlEtape(archiveId, etapeSuivante(verification.etapes, "sequences")));
    } catch (e) {
      setOccupe(false);
      setErreur(e instanceof Error ? e.message : t("echec_validation"));
    }
  }

  return (
    <CadreEtape
      etape="sequences"
      titre={t("titre")}
      intro={t("intro", { n: sequences.length })}
      mention={mentions.decoupage}
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            {t("gardees", { n: sequences.length })}
          </span>
          <Bouton onClick={valider} disabled={occupe || sequences.length === 0}>
            {t("valider")}
          </Bouton>
        </>
      }
    >
      {sequences.length === 0 ? (
        <EtatEcran
          etat="vide"
          message={t("vide")}
        />
      ) : (
        <>
          {/* Frise : une case par séquence, de la largeur de sa durée. */}
          <div className="flex h-7 gap-1" aria-hidden="true">
            {sequences.map((s, i) => (
              <button
                key={s.id}
                type="button"
                tabIndex={-1}
                onClick={() => setChoisie(s.id)}
                style={{ flexGrow: Math.max(1, (s.fin_s ?? 0) - (s.debut_s ?? 0)) / total }}
                className={cx(
                  "rounded-sm",
                  choisie === s.id ? "bg-encre" : i % 2 ? "bg-surface" : "bg-sureleve",
                )}
              />
            ))}
          </div>

          <table className="mt-6 w-full text-start">
            <thead>
              <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.apercu")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.numero")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.debut_fin")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.duree")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.pourquoi")}</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">{t("colonnes.actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {sequences.map((s, i) => (
                <Ligne
                  key={s.id}
                  sequence={s}
                  suivante={sequences[i + 1]}
                  choisie={choisie === s.id}
                  occupe={occupe}
                  recoupe={recoupe?.id === s.id ? recoupe.valeur : null}
                  ouvrirRecoupe={() =>
                    setRecoupe({ id: s.id, valeur: minutesSecondes(((s.debut_s ?? 0) + (s.fin_s ?? 0)) / 2) })
                  }
                  changerRecoupe={(valeur) => setRecoupe({ id: s.id, valeur })}
                  fermerRecoupe={() => setRecoupe(null)}
                  fusionner={(autre) =>
                    agir(() => api.creer(`/archives/${archive.id}/sequences/fusion`, { ids: [s.id, autre] }))
                  }
                  recouper={(a_s) => agir(() => api.creer(`/sequences/${s.id}/recoupe`, { a_s }))}
                  supprimer={() => agir(() => api.supprimer(`/sequences/${s.id}`))}
                  choisir={() => setChoisie(s.id)}
                />
              ))}
            </tbody>
          </table>
        </>
      )}
      {erreur && (
        <p role="alert" className="mt-4 text-petit text-erreur">
          {erreur}
        </p>
      )}
    </CadreEtape>
  );
}

/** « 01:20 » ou « 80 » → 80 secondes ; null si illisible. Chiffres arabes (٠ à ٩) acceptés. */
export function lireTemps(texte: string): number | null {
  const t = texte.trim().replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660));
  const m = /^(\d+):([0-5]?\d)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

function Ligne({
  sequence: s,
  suivante,
  choisie,
  occupe,
  recoupe,
  ouvrirRecoupe,
  changerRecoupe,
  fermerRecoupe,
  fusionner,
  recouper,
  supprimer,
  choisir,
}: {
  sequence: SequenceAVerifier;
  suivante?: SequenceAVerifier;
  choisie: boolean;
  occupe: boolean;
  recoupe: string | null;
  ouvrirRecoupe: () => void;
  changerRecoupe: (v: string) => void;
  fermerRecoupe: () => void;
  fusionner: (autre: string) => void;
  recouper: (a_s: number) => void;
  supprimer: () => void;
  choisir: () => void;
}) {
  const t = useTranslations("verifier_sequences");
  const f = useFormats();
  const raison = useRaisonCoupure();
  const debut = s.debut_s ?? 0;
  const fin = s.fin_s ?? 0;
  const point = recoupe !== null ? lireTemps(recoupe) : null;
  const pointValide = point !== null && point > debut && point < fin;
  const lien = "text-petit text-encre underline hover:no-underline disabled:text-secondaire disabled:no-underline";
  return (
    <tr className={cx("border-b border-bordure align-top", choisie && "bg-surface")} onClick={choisir}>
      <td className="w-40 py-3 pe-4">
        <ApercuSequence apercu={s.apercu} vignette={s.vignette} libelle={t("apercu", { numero: s.numero })} />
      </td>
      <td className="py-3 pe-4 text-corps">{s.numero}</td>
      <td className="py-3 pe-4 text-corps whitespace-nowrap">
        {t("plage", { debut: minutesSecondes(debut), fin: minutesSecondes(fin) })}
      </td>
      <td className="py-3 pe-4 text-corps whitespace-nowrap">{f.duree(fin - debut)}</td>
      <td className="py-3 pe-4 text-corps">{raison(s.raison_coupure)}</td>
      <td className="py-3">
        {recoupe === null ? (
          <div className="flex justify-end gap-4">
            <button
              type="button"
              className={lien}
              disabled={occupe || !suivante}
              title={suivante ? t("fusionner_titre", { numero: suivante.numero }) : t("derniere")}
              onClick={() => suivante && fusionner(suivante.id)}
            >
              {t("fusionner")}
              <span className="sr-only">{t("fusionner_sr", { numero: s.numero })}</span>
            </button>
            <button type="button" className={lien} disabled={occupe} onClick={ouvrirRecoupe}>
              {t("recouper")}
              <span className="sr-only">{t("sequence_sr", { numero: s.numero })}</span>
            </button>
            <button
              type="button"
              className={lien}
              disabled={occupe}
              onClick={() => {
                if (window.confirm(t("supprimer_confirmer", { numero: s.numero }))) supprimer();
              }}
            >
              {t("supprimer")}
              <span className="sr-only">{t("sequence_sr", { numero: s.numero })}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="text-petit text-secondaire" htmlFor={`coupe-${s.id}`}>
              {t("couper_a")}
            </label>
            <input
              id={`coupe-${s.id}`}
              value={recoupe}
              dir="ltr"
              inputMode="numeric"
              onChange={(e) => changerRecoupe(e.target.value)}
              className="h-9 w-20 rounded-md border border-bordure-forte px-2 text-petit"
              aria-describedby={`aide-coupe-${s.id}`}
            />
            <Bouton taille="petit" disabled={occupe || !pointValide} onClick={() => point !== null && recouper(point)}>
              {t("couper")}
            </Bouton>
            <button type="button" className={lien} onClick={fermerRecoupe}>
              {t("annuler")}
            </button>
            <span id={`aide-coupe-${s.id}`} className="w-full text-end text-legende text-secondaire">
              {t("aide_coupe", { debut: minutesSecondes(debut), fin: minutesSecondes(fin) })}
            </span>
          </div>
        )}
      </td>
    </tr>
  );
}

/**
 * Pourquoi la coupe est ici, dans la langue du site. Le worker écrit sa raison en français,
 * sous cinq formes fixes (pipelines/decoupage.py) ; une autre forme est rendue telle quelle.
 */
function useRaisonCoupure() {
  const t = useTranslations("verifier_sequences.raisons");
  const f = useFormats();
  return function raisonCoupure(raison: string | null | undefined): React.ReactNode {
    if (!raison) return t("non_precisee");
    if (raison === "fin de l'archive") return t("fin");
    if (raison === "durée maximale atteinte") return t("duree_max");
    const pause = /^pause de (\d+(?:,\d+)?) s$/.exec(raison);
    if (pause) return t("pause", { secondes: f.nombre(Number(pause[1]!.replace(",", "."))) });
    const sujet = /^changement de sujet à ([\d:]+)$/.exec(raison);
    if (sujet) return t("sujet", { temps: sujet[1]! });
    const plan = /^changement de plan à ([\d:]+)$/.exec(raison);
    if (plan) return t("plan", { temps: plan[1]! });
    return <span lang="fr">{raison}</span>;
  };
}
