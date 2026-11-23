"use client";

import { Check } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";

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

const FILTRES: Array<{ id: Filtre; libelle: string }> = [
  { id: "a_traiter", libelle: "À traiter" },
  { id: "retraits", libelle: "Retraits" },
  { id: "sous_titres", libelle: "Sous-titres" },
  { id: "usages", libelle: "Usages" },
  { id: "traites", libelle: "Traités" },
];

const QUI: Record<string, string> = { personne: "personne filmée", proche: "proche de la personne filmée", mandataire: "personne qui agit pour elle" };
const TYPES: Record<string, string> = { sous_titres: "Erreur de sous-titres", usage_non_autorise: "Usage non autorisé", autre: "Autre signalement" };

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

function quand(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}

type Etat = { etat: "chargement" } | { etat: "pret"; elements: Element[] } | { etat: "erreur"; message: string };

/** D4 · Les demandes de retrait (urgentes, déjà bloquées) et les signalements ; chaque décision va au journal. */
export function PageSignalementsClient() {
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
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [essai]);

  const visibles = etat.etat === "pret" ? filtrer(etat.elements, filtre) : [];
  const idDe = (e: Element) => (e.genre === "retrait" ? e.r.id : e.s.id);
  const actif = visibles.find((e) => idDe(e) === choisi) ?? visibles[0];
  const aTraiter = etat.etat === "pret" ? filtrer(etat.elements, "a_traiter").length : 0;

  return (
    <div className="mx-auto max-w-[1100px]">
      <h1 className="text-h1 font-semibold">Signalements et demandes de retrait</h1>
      <p className="mt-2 text-corps-large text-secondaire">
        Une demande de retrait bloque la séquence tout de suite. L&apos;équipe décide ensuite, et chaque décision est
        inscrite au journal.
      </p>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrer">
        {FILTRES.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filtre === f.id}
            onClick={() => setFiltre(f.id)}
            className={cx(
              "h-10 rounded-full px-4 text-petit font-medium",
              filtre === f.id ? "bg-encre text-inverse" : "bg-surface text-encre hover:bg-sureleve",
            )}
          >
            {f.libelle}
            {f.id === "a_traiter" && etat.etat === "pret" ? ` (${aTraiter})` : ""}
          </button>
        ))}
      </div>

      {etat.etat === "chargement" && <div role="status" aria-label="Chargement des signalements" className="mt-6 h-64 rounded-xl bg-surface" />}
      {etat.etat === "erreur" && <EtatEcran etat="erreur" message={etat.message} reessayer={recharger} className="mt-6" />}
      {etat.etat === "pret" &&
        (visibles.length === 0 ? (
          <EtatEcran etat="vide" className="mt-6" message={filtre === "a_traiter" ? "Rien à traiter. Tout est à jour." : "Rien dans cette liste."} />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_460px]">
            <table className="w-full self-start text-start">
              <thead>
                <tr className="font-narrow text-meta text-secondaire">
                  <th scope="col" className="px-2 py-2 font-normal">Signalement</th>
                  <th scope="col" className="px-2 py-2 font-normal">Reçu</th>
                  <th scope="col" className="px-2 py-2 font-normal">Statut</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((e) => {
                  const id = idDe(e);
                  const titre = e.genre === "retrait" ? "Demande de retrait" : (TYPES[e.s.type] ?? "Signalement");
                  const sequence = e.genre === "retrait" ? e.r.sequence_titre : e.s.sequence_titre;
                  const cree = e.genre === "retrait" ? e.r.cree_le : e.s.cree_le;
                  return (
                    <tr key={id} className={cx("border-t border-bordure", actif && idDe(actif) === id && "bg-surface")}>
                      <td className="px-2 py-3">
                        <button type="button" onClick={() => setChoisi(id)} className="text-start text-corps font-medium hover:underline">
                          {titre}
                        </button>
                        <p className="font-narrow text-meta text-secondaire">{sequence ?? "Séquence"}</p>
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
  if (e.genre === "retrait") {
    if (e.r.statut === "a_decider") return <Badge etat="bloque">Urgent</Badge>;
    return <Badge etat="neutre">{e.r.statut === "retiree" ? "Retirée" : "Rétablie"}</Badge>;
  }
  if (e.s.statut === "ouvert") return <Badge etat="non-relu">À examiner</Badge>;
  return <Badge etat="neutre">{e.s.statut === "traite" ? "Traité" : "Rejeté"}</Badge>;
}

/** Examen d'une demande de retrait : la séquence est déjà bloquée ; l'équipe retire ou rétablit. */
function ExamenRetrait({ retrait: r, apresDecision }: { retrait: Retrait; apresDecision: () => void }) {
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
        `Retirer définitivement « ${r.sequence_titre ?? "cette séquence"} » ? ${r.licences_suspendues} licence(s) en cours seront annulées et remboursées (remboursement simulé en démo).`,
      )
    )
      return;
    setEnvoi(true);
    setErreur(null);
    try {
      await api.creer(`/admin/retraits/${r.id}/decision`, { decision, motif: motif.trim() });
      apresDecision();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La décision n'a pas pu être enregistrée.");
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <section aria-labelledby="titre-retrait" className="self-start rounded-xl border border-bordure bg-surface p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="titre-retrait" className="text-h3 font-semibold">
          Demande de retrait
        </h2>
        {aDecider && <Badge etat="bloque">Séquence bloquée</Badge>}
      </div>
      <p className="mt-3 text-corps font-medium">{r.sequence_titre ?? "Séquence"}</p>
      <div className="mt-3 rounded-xl bg-surface p-4">
        <p className="text-petit text-secondaire">
          {QUI[r.qui] ? `Demande d'une ${QUI[r.qui]}` : "Demande"}, le {quand(r.cree_le)}
          {r.moment ? ` · moment : ${r.moment}` : ""}
        </p>
        <p className="mt-2 whitespace-pre-line font-parole text-parole-petite text-encre">« {r.message} »</p>
      </div>
      <ol className="mt-4 flex flex-col gap-3">
        <Etape faite titre="Séquence bloquée" detail={`Automatiquement, dès la réception, le ${quand(r.cree_le)}`} />
        <Etape faite titre="Licences en cours suspendues" detail={`${r.licences_suspendues} licence(s)`} />
        <Etape faite titre="Archiveur informé" detail="Inscrit au journal (pas d'e-mail en démo)" />
        <Etape faite={!aDecider} titre="Décision de l'équipe" detail={aDecider ? "À prendre" : r.statut === "retiree" ? "Retirée définitivement" : "Séquence rétablie"} />
      </ol>
      {aDecider && (
        <>
          <div className="mt-4 flex flex-col gap-2">
            <CaseACocher
              libelle="Identité de la personne vérifiée"
              aide={r.a_piece_identite ? "Pièce jointe à la demande : supprimée dès la décision." : "Aucune pièce jointe."}
              checked={identite}
              onChange={(e) => setIdentite(e.target.checked)}
            />
            <CaseACocher
              libelle="Aucun accord signé trouvé chez l'archiveur"
              checked={sansAccord}
              onChange={(e) => setSansAccord(e.target.checked)}
            />
          </div>
          <label htmlFor="motif-retrait" className="mt-4 block text-petit text-secondaire">
            Motif de la décision (inscrit au journal)
          </label>
          <textarea
            id="motif-retrait"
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
              Rétablir la séquence
            </Bouton>
            <Bouton className="flex-1" disabled={envoi || !motif.trim() || !identite || !sansAccord} onClick={() => decider("retirer")}>
              Retirer définitivement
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
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  async function decider(decision: "traite" | "rejete") {
    setEnvoi(true);
    setErreur(null);
    try {
      await api.creer(`/admin/signalements/${s.id}/decision`, { decision });
      apresDecision();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "La décision n'a pas pu être enregistrée.");
    } finally {
      setEnvoi(false);
    }
  }
  return (
    <section aria-labelledby="titre-signalement" className="self-start rounded-xl border border-bordure bg-surface p-6">
      <h2 id="titre-signalement" className="text-h3 font-semibold">
        {TYPES[s.type] ?? "Signalement"}
      </h2>
      <p className="mt-2 text-corps font-medium">{s.sequence_titre ?? "Séquence"}</p>
      <p className="mt-3 rounded-xl bg-surface p-4 text-corps text-encre">{s.message}</p>
      <p className="mt-2 text-petit text-secondaire">Un signalement ne bloque pas la séquence.</p>
      {erreur && (
        <p role="alert" className="mt-3 text-petit text-erreur">
          {erreur}
        </p>
      )}
      {s.statut === "ouvert" && (
        <div className="mt-4 flex gap-3">
          <Bouton variante="secondaire" disabled={envoi} onClick={() => decider("rejete")}>
            Rejeter
          </Bouton>
          <Bouton className="flex-1" disabled={envoi} onClick={() => decider("traite")}>
            Marquer comme traité
          </Bouton>
        </div>
      )}
    </section>
  );
}
