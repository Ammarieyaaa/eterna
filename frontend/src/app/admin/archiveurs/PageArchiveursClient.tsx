"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { message } from "@/components/Parametres";
import type { ArchiveurAdmin } from "@/lib/admin";
import { api } from "@/lib/api";

type Liste = { a_verifier: ArchiveurAdmin[]; traites: ArchiveurAdmin[] };

function date(iso: string | null): string {
  return iso ? new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(iso)) : "Jamais";
}

/** D3 · Un archiveur ne publie rien tant que son compte n'est pas vérifié par l'équipe. */
export function PageArchiveursClient() {
  const [liste, setListe] = useState<Liste | null>(null);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(() => {
    setErreur(false);
    api
      .lire<Liste>("/admin/archiveurs")
      .then(setListe)
      .catch(() => setErreur(true));
  }, []);
  useEffect(charger, [charger]);

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-8">
      <div>
        <h1 className="text-h1 font-semibold">Nouveaux archiveurs</h1>
        <p className="mt-2 text-corps text-secondaire">Un archiveur ne peut rien publier tant que son compte n&apos;est pas vérifié.</p>
      </div>
      {erreur && <EtatEcran etat="erreur" message="La liste n'a pas pu être chargée." reessayer={charger} />}
      {!erreur && !liste && <EtatEcran etat="chargement" />}
      {liste && (
        <>
          <section aria-labelledby="titre-a-verifier">
            <h2 id="titre-a-verifier" className="text-h2 font-semibold">
              À vérifier
            </h2>
            {liste.a_verifier.length === 0 ? (
              <p className="mt-3 text-corps text-secondaire">Aucun compte à vérifier.</p>
            ) : (
              <ul className="mt-3 divide-y divide-bordure border-t border-bordure">
                {liste.a_verifier.map((a) => (
                  <LigneAVerifier key={a.id} archiveur={a} apres={charger} />
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="titre-traites">
            <h2 id="titre-traites" className="text-h2 font-semibold">
              Vérifiés récemment
            </h2>
            {liste.traites.length === 0 ? (
              <p className="mt-3 text-corps text-secondaire">Aucun compte vérifié pour l&apos;instant.</p>
            ) : (
              <table className="mt-3 w-full text-start">
                <thead>
                  <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                    <th scope="col" className="py-2 pe-4 font-normal">Organisation</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Vérifié le</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Par</th>
                    <th scope="col" className="py-2 font-normal">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {liste.traites.map((a) => (
                    <tr key={a.id} className="border-b border-bordure">
                      <td className="py-3 pe-4">
                        <p className="text-corps font-medium">{a.organisation ?? a.nom}</p>
                        <p className="font-narrow text-meta text-secondaire">
                          {a.nom}, {a.archives} archive{a.archives > 1 ? "s" : ""}
                        </p>
                      </td>
                      <td className="py-3 pe-4 text-corps">{date(a.verifie_le)}</td>
                      <td className="py-3 pe-4 text-corps">{a.verifie_par ?? "Compte existant avant la vérification"}</td>
                      <td className="py-3">
                        {a.statut === "verifie" ? (
                          <Badge etat="valide">Vérifié</Badge>
                        ) : (
                          <span className="flex flex-col gap-1">
                            <Badge etat="bloque">Refusé</Badge>
                            {a.motif && <span className="text-petit text-secondaire">{a.motif}</span>}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function LigneAVerifier({ archiveur: a, apres }: { archiveur: ArchiveurAdmin; apres: () => void }) {
  const [refus, setRefus] = useState(false);
  const [motif, setMotif] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function decider(decision: "valider" | "refuser") {
    setOccupe(true);
    setErreur(null);
    try {
      await api.creer(`/admin/archiveurs/${a.id}/decision`, decision === "refuser" ? { decision, motif } : { decision });
      apres();
    } catch (e) {
      setErreur(message(e, "La décision n'a pas été enregistrée. Réessayez."));
      setOccupe(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-[200px] flex-1">
          <p className="text-corps font-medium">{a.organisation ?? a.nom}</p>
          <p className="font-narrow text-meta text-secondaire">
            {a.nom} · {a.email} · inscrit le {date(a.cree_le)}
          </p>
        </div>
        {a.document ? (
          <a href={a.document} target="_blank" rel="noreferrer" className="text-petit text-encre underline">
            Voir le document
          </a>
        ) : (
          <span className="text-petit text-secondaire">Aucun document envoyé</span>
        )}
        <Badge etat="non-relu">À vérifier</Badge>
        <Bouton variante="secondaire" taille="petit" onClick={() => setRefus(true)} disabled={occupe}>
          Refuser
        </Bouton>
        <Bouton taille="petit" onClick={() => decider("valider")} disabled={occupe}>
          Valider<span className="sr-only"> : {a.organisation ?? a.nom}</span>
        </Bouton>
      </div>
      {refus && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface p-4">
          <label htmlFor={`motif-${a.id}`} className="text-petit font-medium text-encre">
            Motif du refus (l&apos;archiveur le verra)
          </label>
          <textarea
            id={`motif-${a.id}`}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            rows={2}
            maxLength={500}
            className={`${classesSaisie} h-auto py-2`}
          />
          <div className="flex gap-3">
            <Bouton taille="petit" onClick={() => decider("refuser")} disabled={occupe || !motif.trim()}>
              Confirmer le refus
            </Bouton>
            <Bouton variante="secondaire" taille="petit" onClick={() => setRefus(false)}>
              Annuler
            </Bouton>
          </div>
        </div>
      )}
      {erreur && (
        <p role="alert" className="text-petit text-erreur">
          {erreur}
        </p>
      )}
    </li>
  );
}
