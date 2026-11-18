"use client";

import { Download, Film } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import {
  formaterDateCourte,
  formaterMontantDT,
  genererCsvRevenus,
  LIBELLES_USAGE,
  type LigneRevenu,
  type RevenusArchiveur,
} from "@/lib/revenus";

type Etat =
  | { statut: "chargement" }
  | { statut: "pret"; revenus: RevenusArchiveur }
  | { statut: "erreur"; message: string };

/** C12 · Page Revenus de l'archiveur (maquette docs/maquettes/C12.jpg). */
export function PageRevenusClient() {
  const [etat, setEtat] = useState<Etat>({ statut: "chargement" });
  const [essai, setEssai] = useState(0);

  const charger = useCallback(() => {
    let annule = false;
    setEtat({ statut: "chargement" });
    api
      .lire<RevenusArchiveur>("/archiveur/revenus")
      .then((revenus) => {
        if (!annule) setEtat({ statut: "pret", revenus });
      })
      .catch((e: unknown) => {
        if (annule) return;
        const message =
          e instanceof ErreurApi && (e.code === "interdit" || e.code === "introuvable")
            ? "Accès interdit : cette page est réservée aux archiveurs."
            : e instanceof Error
              ? e.message
              : "Le chargement des revenus a échoué.";
        setEtat({ statut: "erreur", message });
      });
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    const annuler = charger();
    return () => {
      annuler();
    };
  }, [charger, essai]);

  function telechargerReleve(lignes: LigneRevenu[]) {
    const csv = genererCsvRevenus(lignes);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `eterna-releve-revenus-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-[1200px]">
      {/* En-tête avec titre et bouton Télécharger le relevé */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-h1 font-bold text-encre">Revenus</h1>
        {etat.statut === "pret" && (
          <button
            type="button"
            onClick={() => telechargerReleve(etat.revenus.lignes)}
            disabled={etat.revenus.lignes.length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-bordure bg-fond px-5 text-petit font-medium text-encre transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-4 text-secondaire" strokeWidth={1.75} aria-hidden="true" />
            Télécharger le relevé
          </button>
        )}
      </div>

      {etat.statut === "chargement" && <SqueletteRevenus />}
      {etat.statut === "erreur" && (
        <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} className="mt-8" />
      )}
      {etat.statut === "pret" && <ContenuRevenus revenus={etat.revenus} />}
    </div>
  );
}

export function SqueletteRevenus() {
  return (
    <div role="status" aria-label="Chargement des revenus" className="mt-8 animate-pulse space-y-8">
      {/* 3 cartes du haut */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-36 rounded-2xl bg-surface" />
        <div className="h-36 rounded-2xl bg-surface" />
        <div className="h-36 rounded-2xl bg-surface" />
      </div>

      {/* Titre section */}
      <div className="h-8 w-64 rounded bg-surface" />

      {/* Tableau squelette */}
      <div className="space-y-4">
        <div className="h-10 w-full rounded bg-surface" />
        <div className="h-16 w-full rounded bg-surface" />
        <div className="h-16 w-full rounded bg-surface" />
        <div className="h-16 w-full rounded bg-surface" />
      </div>
    </div>
  );
}

function ContenuRevenus({ revenus }: { revenus: RevenusArchiveur }) {
  const { ce_mois_ci_millimes, licences_vendues_mois, prochain_virement_texte, lignes } = revenus;

  return (
    <div className="mt-8">
      {/* Indicateurs en 3 cartes */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {/* Carte 1 : Ce mois-ci */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface p-6">
          <span className="text-petit text-secondaire">Ce mois-ci</span>
          <p className="mt-3 text-h1 font-bold text-encre">
            {formaterMontantDT(ce_mois_ci_millimes, false)}
          </p>
          <p className="mt-2 text-petit text-secondaire">votre part de 70 %</p>
        </div>

        {/* Carte 2 : Licences vendues */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface p-6">
          <span className="text-petit text-secondaire">Licences vendues</span>
          <p className="mt-3 text-h1 font-bold text-encre">{licences_vendues_mois}</p>
          <p className="mt-2 text-petit text-secondaire">ce mois-ci</p>
        </div>

        {/* Carte 3 : Prochain virement */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface p-6">
          <span className="text-petit text-secondaire">Prochain virement</span>
          <p className="mt-3 text-h1 font-bold text-encre">{prochain_virement_texte}</p>
          <p className="mt-2 text-petit text-secondaire">Mode démo : aucun virement réel n&apos;est effectué.</p>
        </div>
      </div>

      {/* Section Dernières licences vendues */}
      <h2 className="mt-12 text-h2 font-semibold text-encre">Dernières licences vendues</h2>

      {lignes.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-surface p-8 text-center">
          <p className="text-corps font-medium text-encre">Aucune licence vendue pour le moment.</p>
          <p className="mt-2 text-petit text-secondaire">
            Dès qu&apos;une séquence issue de vos archives est licenciée, elle apparaîtra ici avec le détail de
            votre part (70 %) et de la commission Eterna (30 %).
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left" aria-label="Dernières licences vendues">
              <thead>
                <tr className="border-b border-bordure text-petit font-medium text-secondaire">
                  <th scope="col" className="pb-3 w-28">
                    Date
                  </th>
                  <th scope="col" className="pb-3">
                    Séquence
                  </th>
                  <th scope="col" className="pb-3">
                    Usage
                  </th>
                  <th scope="col" className="pb-3">
                    Prix
                  </th>
                  <th scope="col" className="pb-3">
                    Votre part
                  </th>
                  <th scope="col" className="pb-3">
                    Part Eterna
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {lignes.map((ligne) => (
                  <tr key={ligne.id} className="text-corps">
                    <td className="py-4 text-secondaire align-middle">
                      {formaterDateCourte(ligne.date)}
                    </td>
                    <td className="py-4 align-middle">
                      <div className="flex items-center gap-3">
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-sureleve flex items-center justify-center">
                          {ligne.vignette_url ? (
                            // Vignette renvoyée par l'API (lien signé) : jamais d'image dans le dépôt.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ligne.vignette_url}
                              alt=""
                              className="size-full object-cover"
                            />
                          ) : (
                            <Film className="size-5 text-attenue" strokeWidth={1.5} aria-hidden="true" />
                          )}
                        </div>
                        <span className="font-medium text-encre line-clamp-2">
                          {ligne.sequence_titre}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 text-encre align-middle">
                      {LIBELLES_USAGE[ligne.usage] ?? ligne.usage}
                    </td>
                    <td className="py-4 text-encre align-middle">
                      {formaterMontantDT(ligne.prix_millimes)}
                    </td>
                    <td className="py-4 font-medium text-encre align-middle">
                      {formaterMontantDT(ligne.part_archiveur_millimes, false)}
                    </td>
                    <td className="py-4 text-secondaire align-middle">
                      {formaterMontantDT(ligne.part_eterna_millimes, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-6 text-petit text-secondaire">
            Les licences gratuites pour l&apos;éducation ne rapportent rien, mais elles font connaître vos
            archives.
          </p>
        </>
      )}
    </div>
  );
}
