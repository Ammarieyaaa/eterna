"use client";

import { FileText } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";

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

const ONGLETS: Array<{ decision: Decision; libelle: string }> = [
  { decision: "en_attente", libelle: "À examiner" },
  { decision: "acceptee", libelle: "Acceptées" },
  { decision: "refusee", libelle: "Refusées" },
];

/** Vérifications à faire avant d'accepter (toutes cochées pour pouvoir accepter). */
export const VERIFICATIONS = [
  "Le nom correspond au compte",
  "Le document date de moins d'un an",
  "L'établissement enseigne ou fait de la recherche",
];

function heure(iso: string): string {
  const d = new Date(iso);
  const aujourdhui = new Date().toDateString() === d.toDateString();
  return aujourdhui
    ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(d).replace(":", " h ")
    : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(d);
}

type Liste = { etat: "chargement" } | { etat: "pret"; demandes: DemandeAdmin[] } | { etat: "erreur"; message: string };

/** D2 · L'équipe examine chaque justificatif, puis accepte (licence gratuite) ou refuse avec une raison. */
export function PageEducationClient() {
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
        if (!annule) setListe({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [onglet, essai]);

  return (
    <div className="mx-auto max-w-[1100px]">
      <h1 className="text-h1 font-semibold">Demandes de licence éducation</h1>
      <p className="mt-2 text-corps-large text-secondaire">
        Vérifiez le justificatif, puis acceptez ou refusez. Le demandeur voit la réponse dans son espace (mode démo :
        aucun e-mail n&apos;est envoyé).
      </p>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrer les demandes">
        {ONGLETS.map((o) => (
          <button
            key={o.decision}
            type="button"
            aria-pressed={onglet === o.decision}
            onClick={() => setOnglet(o.decision)}
            className={cx(
              "h-10 rounded-full px-4 text-petit font-medium",
              onglet === o.decision ? "bg-encre text-inverse" : "bg-surface text-encre hover:bg-sureleve",
            )}
          >
            {o.libelle}
            {onglet === o.decision && liste.etat === "pret" ? ` (${liste.demandes.length})` : ""}
          </button>
        ))}
      </div>

      {liste.etat === "chargement" && (
        <div role="status" aria-label="Chargement des demandes" className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px]">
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
            message={onglet === "en_attente" ? "Aucune demande à examiner. Tout est à jour." : "Aucune demande dans cette liste."}
          />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px]">
            <table className="w-full self-start text-start">
              <thead>
                <tr className="font-narrow text-meta text-secondaire">
                  <th scope="col" className="px-2 py-2 font-normal">Demandeur</th>
                  <th scope="col" className="px-2 py-2 font-normal">Séquence</th>
                  <th scope="col" className="px-2 py-2 font-normal">Envoyée</th>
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
                        {d.createur ?? "Demandeur"}
                      </button>
                      <p className="font-narrow text-meta text-secondaire">{d.etablissement}</p>
                    </td>
                    <td className="px-2 py-3 text-corps">{d.sequence_titre ?? "Séquence"}</td>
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
      .catch((e: unknown) => setErreurChargement(e instanceof Error ? e.message : "Le chargement a échoué."));
  }, [demandeId]);

  if (erreurChargement) return <EtatEcran etat="erreur" message={erreurChargement} reessayer={apresDecision} />;
  if (!demande) return <div role="status" aria-label="Chargement de la demande" className="h-64 rounded-xl bg-surface" />;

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
      setErreur(e instanceof Error ? e.message : "La décision n'a pas pu être enregistrée.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section aria-labelledby="titre-examen" className="self-start rounded-xl border border-bordure bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="titre-examen" className="text-h3 font-semibold">
            {demande.createur ?? "Demandeur"}
          </h2>
          <p className="text-petit text-secondaire">
            {demande.statut_personne}, {demande.etablissement}
          </p>
        </div>
        {demande.decision === "acceptee" ? (
          <Badge etat="valide">Acceptée</Badge>
        ) : demande.decision === "refusee" ? (
          <Badge etat="bloque">Refusée</Badge>
        ) : (
          <Badge etat="non-relu">À examiner</Badge>
        )}
      </div>
      <dl className="mt-4">
        {[
          ["Séquence", demande.sequence_titre ?? "Séquence retirée"],
          ["Cours ou projet", demande.projet],
          ["Envoyée", new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(demande.cree_le))],
          ["Compte", demande.courriel ?? "Compte supprimé"],
        ].map(([terme, valeur]) => (
          <div key={terme} className="flex justify-between gap-4 py-1.5">
            <dt className="text-corps text-secondaire">{terme}</dt>
            <dd className="text-end text-corps text-encre">{valeur}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex items-center gap-4 rounded-xl bg-surface p-4">
        <FileText aria-hidden="true" className="size-8 shrink-0 text-secondaire" strokeWidth={1.25} />
        {demande.justificatif ? (
          <div>
            <p className="text-corps text-encre">Justificatif</p>
            <a href={demande.justificatif} target="_blank" rel="noreferrer" className="text-petit text-encre underline">
              Ouvrir en grand
            </a>
            <p className="text-legende text-secondaire">Lien valable quelques minutes.</p>
          </div>
        ) : (
          <p className="text-petit text-secondaire">Aucun justificatif joint à cette demande.</p>
        )}
      </div>

      {aExaminer ? (
        <>
          <h3 className="mt-5 text-corps font-medium">Avant de décider</h3>
          <div className="mt-2 flex flex-col gap-2">
            {VERIFICATIONS.map((v, i) => (
              <CaseACocher
                key={v}
                libelle={v}
                checked={coches[i]}
                onChange={(e) => setCoches((c) => c.map((x, j) => (j === i ? e.target.checked : x)))}
              />
            ))}
          </div>
          <label htmlFor="raison-refus" className="mt-4 block text-petit text-secondaire">
            Raison en cas de refus
          </label>
          <textarea
            id="raison-refus"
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
              Refuser
            </Bouton>
            <Bouton className="flex-1" disabled={envoi || !toutCoche} onClick={() => decider("accepter")}>
              Accepter
            </Bouton>
          </div>
          {!toutCoche && <p className="mt-2 text-legende text-secondaire">Cochez les trois vérifications pour accepter.</p>}
        </>
      ) : (
        demande.motif_refus && <p className="mt-4 text-petit text-secondaire">Raison du refus : {demande.motif_refus}</p>
      )}
    </section>
  );
}
