"use client";

import { ApercuSequence } from "@/components/ApercuSequence";
import { useRouter } from "next/navigation";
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
import { MENTIONS } from "@/lib/transparence";

/** C5 · L'IA a proposé un découpage : l'archiveur garde, fusionne, recoupe ou supprime, puis valide. */
export function PageSequencesClient({ archiveId }: { archiveId: string }) {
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
      setErreur(e instanceof Error ? e.message : "L'opération a échoué.");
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
      setErreur(e instanceof Error ? e.message : "La validation a échoué.");
    }
  }

  return (
    <CadreEtape
      etape="sequences"
      titre="Vérifiez les séquences"
      intro={`La vidéo a été découpée automatiquement en ${sequences.length} séquence${sequences.length > 1 ? "s" : ""}. Gardez, fusionnez, recoupez ou supprimez.`}
      mention={MENTIONS.decoupage}
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            {sequences.length} séquence{sequences.length > 1 ? "s" : ""} gardée{sequences.length > 1 ? "s" : ""}
          </span>
          <Bouton onClick={valider} disabled={occupe || sequences.length === 0}>
            Valider les séquences
          </Bouton>
        </>
      }
    >
      {sequences.length === 0 ? (
        <EtatEcran
          etat="vide"
          message="L'IA n'a proposé aucune séquence pour cette archive. Rien à publier pour l'instant."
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

          <table className="mt-6 w-full text-left">
            <thead>
              <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                <th scope="col" className="py-2 pr-4 font-normal">Aperçu</th>
                <th scope="col" className="py-2 pr-4 font-normal">N°</th>
                <th scope="col" className="py-2 pr-4 font-normal">Début et fin</th>
                <th scope="col" className="py-2 pr-4 font-normal">Durée</th>
                <th scope="col" className="py-2 pr-4 font-normal">Pourquoi la coupe est ici</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Actions</span></th>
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

/** « 01:20 » ou « 80 » → 80 secondes ; null si illisible. */
export function lireTemps(texte: string): number | null {
  const t = texte.trim();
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
  const debut = s.debut_s ?? 0;
  const fin = s.fin_s ?? 0;
  const point = recoupe !== null ? lireTemps(recoupe) : null;
  const pointValide = point !== null && point > debut && point < fin;
  const lien = "text-petit text-encre underline hover:no-underline disabled:text-secondaire disabled:no-underline";
  return (
    <tr className={cx("border-b border-bordure align-top", choisie && "bg-surface")} onClick={choisir}>
      <td className="w-40 py-3 pr-4">
        <ApercuSequence apercu={s.apercu} vignette={s.vignette} libelle={`Aperçu de la séquence ${s.numero}`} />
      </td>
      <td className="py-3 pr-4 text-corps">{s.numero}</td>
      <td className="py-3 pr-4 text-corps whitespace-nowrap">
        {minutesSecondes(debut)} à {minutesSecondes(fin)}
      </td>
      <td className="py-3 pr-4 text-corps whitespace-nowrap">{Math.round(fin - debut)} s</td>
      <td className="py-3 pr-4 text-corps">{s.raison_coupure ?? "Non précisée"}</td>
      <td className="py-3">
        {recoupe === null ? (
          <div className="flex justify-end gap-4">
            <button
              type="button"
              className={lien}
              disabled={occupe || !suivante}
              title={suivante ? `Fusionner avec la séquence ${suivante.numero}` : "Dernière séquence"}
              onClick={() => suivante && fusionner(suivante.id)}
            >
              Fusionner<span className="sr-only"> la séquence {s.numero} avec la suivante</span>
            </button>
            <button type="button" className={lien} disabled={occupe} onClick={ouvrirRecoupe}>
              Recouper<span className="sr-only"> la séquence {s.numero}</span>
            </button>
            <button
              type="button"
              className={lien}
              disabled={occupe}
              onClick={() => {
                if (window.confirm(`Supprimer la séquence ${s.numero} ? Sa transcription reste gardée avec l'archive.`)) supprimer();
              }}
            >
              Supprimer<span className="sr-only"> la séquence {s.numero}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="text-petit text-secondaire" htmlFor={`coupe-${s.id}`}>
              Couper à
            </label>
            <input
              id={`coupe-${s.id}`}
              value={recoupe}
              onChange={(e) => changerRecoupe(e.target.value)}
              className="h-9 w-20 rounded-md border border-bordure-forte px-2 text-petit"
              aria-describedby={`aide-coupe-${s.id}`}
            />
            <Bouton taille="petit" disabled={occupe || !pointValide} onClick={() => point !== null && recouper(point)}>
              Couper
            </Bouton>
            <button type="button" className={lien} onClick={fermerRecoupe}>
              Annuler
            </button>
            <span id={`aide-coupe-${s.id}`} className="w-full text-right text-legende text-secondaire">
              Entre {minutesSecondes(debut)} et {minutesSecondes(fin)} (mm:ss)
            </span>
          </div>
        )}
      </td>
    </tr>
  );
}
