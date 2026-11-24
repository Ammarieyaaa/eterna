"use client";

import { Download, Film } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { useFormats } from "@/lib/formats";
import { useTextesRevenus, type LigneRevenu, type RevenusArchiveur } from "@/lib/revenus";

type Etat =
  | { statut: "chargement" }
  | { statut: "pret"; revenus: RevenusArchiveur }
  | { statut: "erreur"; message: string };

/** C12 · Page Revenus de l'archiveur (maquette docs/maquettes/C12.jpg). */
export function PageRevenusClient() {
  const t = useTranslations("revenus_page");
  const tr = useTextesRevenus();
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
            ? t("acces_interdit")
            : e instanceof Error
              ? e.message
              : t("erreur_chargement");
        setEtat({ statut: "erreur", message });
      });
    return () => {
      annule = true;
    };
  }, [t]);

  useEffect(() => {
    const annuler = charger();
    return () => {
      annuler();
    };
  }, [charger, essai]);

  function telechargerReleve(lignes: LigneRevenu[]) {
    const csv = tr.csv(lignes);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = `${t("nom_fichier")}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(lien);
    lien.click();
    document.body.removeChild(lien);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-[1200px]">
      {/* En-tête avec titre et bouton Télécharger le relevé */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-h1 font-bold text-encre">{t("titre")}</h1>
        {etat.statut === "pret" && (
          <button
            type="button"
            onClick={() => telechargerReleve(etat.revenus.lignes)}
            disabled={etat.revenus.lignes.length === 0}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-petit font-medium text-sur-accent transition hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {t("telecharger")}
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
  const t = useTranslations("revenus_page");
  return (
    <div role="status" aria-label={t("chargement")} className="mt-8 animate-pulse space-y-8">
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
  const t = useTranslations("revenus_page");
  const f = useFormats();
  const tr = useTextesRevenus();
  const { ce_mois_ci_millimes, licences_vendues_mois, prochain_virement_date, part_archiveur_pourcent, lignes } = revenus;

  return (
    <div className="mt-8">
      {/* Indicateurs en 3 cartes */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {/* Carte 1 : Ce mois-ci */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface p-6">
          <span className="text-petit text-secondaire">{t("ce_mois")}</span>
          <p className="mt-3 text-h1 font-bold text-encre">{tr.montant(ce_mois_ci_millimes, false)}</p>
          <p className="mt-2 text-petit text-secondaire">{t("votre_part", { pourcent: part_archiveur_pourcent })}</p>
        </div>

        {/* Carte 2 : Licences vendues */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface p-6">
          <span className="text-petit text-secondaire">{t("licences_vendues")}</span>
          <p className="mt-3 text-h1 font-bold text-encre">{f.nombre(licences_vendues_mois)}</p>
          <p className="mt-2 text-petit text-secondaire">{t("ce_mois_minuscule")}</p>
        </div>

        {/* Carte 3 : Prochain virement */}
        <div className="flex flex-col justify-between rounded-2xl bg-surface p-6">
          <span className="text-petit text-secondaire">{t("prochain_virement")}</span>
          <p className="mt-3 text-h1 font-bold text-encre">{tr.prochainVirement(prochain_virement_date)}</p>
          <p className="mt-2 text-petit text-secondaire">{t("mode_demo")}</p>
        </div>
      </div>

      {/* Section Dernières licences vendues */}
      <h2 className="mt-12 text-h2 font-semibold text-encre">{t("dernieres")}</h2>

      {lignes.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-surface p-8 text-center">
          <p className="text-corps font-medium text-encre">{t("vide")}</p>
          <p className="mt-2 text-petit text-secondaire">{t("vide_aide")}</p>
        </div>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-start" aria-label={t("dernieres")}>
              <thead>
                <tr className="border-b border-bordure text-petit font-medium text-secondaire">
                  <th scope="col" className="pb-3 w-28">
                    {t("colonnes.date")}
                  </th>
                  <th scope="col" className="pb-3">
                    {t("colonnes.sequence")}
                  </th>
                  <th scope="col" className="pb-3">
                    {t("colonnes.usage")}
                  </th>
                  <th scope="col" className="pb-3">
                    {t("colonnes.prix")}
                  </th>
                  <th scope="col" className="pb-3">
                    {t("colonnes.votre_part")}
                  </th>
                  <th scope="col" className="pb-3">
                    {t("colonnes.part_eterna")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {lignes.map((ligne) => (
                  <tr key={ligne.id} className="text-corps">
                    <td className="py-4 text-secondaire align-middle">
                      {tr.dateCourte(ligne.date)}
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
                      {tr.usage(ligne.usage)}
                    </td>
                    <td className="py-4 text-encre align-middle">
                      {tr.montant(ligne.prix_millimes)}
                    </td>
                    <td className="py-4 font-medium text-encre align-middle">
                      {tr.montant(ligne.part_archiveur_millimes, false)}
                    </td>
                    <td className="py-4 text-secondaire align-middle">
                      {tr.montant(ligne.part_eterna_millimes, false)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-6 text-petit text-secondaire">
            {t("education_aide")}
          </p>
        </>
      )}
    </div>
  );
}
