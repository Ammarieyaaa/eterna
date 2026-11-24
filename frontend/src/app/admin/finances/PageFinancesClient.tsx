"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { useTextesAdmin, type Finances } from "@/lib/admin";
import { api, BASE_API } from "@/lib/api";
import { useFormats } from "@/lib/formats";

/** Raison de remboursement écrite par l'API (api/admin_gestion.py). */
const RAISON_RETRAIT = "Séquence retirée après une demande de retrait";

/** D5 · Licences payantes du mois, parts 80/20, virements des archiveurs, remboursements. */
export function PageFinancesClient() {
  const t = useTranslations("admin_finances");
  const ta = useTextesAdmin();
  const fo = useFormats();
  const [f, setF] = useState<Finances | null>(null);
  const [erreur, setErreur] = useState(false);
  const [lancement, setLancement] = useState<{ occupe: boolean; message: string | null }>({ occupe: false, message: null });

  const charger = useCallback(() => {
    setErreur(false);
    api
      .lire<Finances>("/admin/finances")
      .then(setF)
      .catch(() => setErreur(true));
  }, []);
  useEffect(charger, [charger]);

  async function lancerVirements() {
    if (!f) return;
    setLancement({ occupe: true, message: null });
    try {
      const r = await api.creer<{ virements: number }>("/admin/virements", { periode: f.periode });
      setLancement({ occupe: false, message: t("virements_enregistres", { n: r.virements }) });
      charger();
    } catch {
      setLancement({ occupe: false, message: t("virements_echec") });
    }
  }

  const prets = f?.virements.filter((v) => v.statut === "pret").length ?? 0;

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-h1 font-semibold">{t("titre")}</h1>
          {f && <p className="mt-1 text-corps text-secondaire first-letter:uppercase">{ta.moisLong(f.periode)}</p>}
        </div>
        {f && (
          <a
            href={`${BASE_API}/admin/finances.csv?periode=${f.periode}`}
            download
            className="inline-flex h-12 items-center rounded-full border border-bordure-forte px-6 text-corps font-medium text-encre hover:bg-surface"
          >
            {t("exporter")}
          </a>
        )}
      </div>
      {erreur && <EtatEcran etat="erreur" message={t("erreur")} reessayer={charger} />}
      {!erreur && !f && <EtatEcran etat="chargement" />}
      {f && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicateur
              libelle={t("licences_payantes")}
              valeur={fo.prix(f.licences_payantes.montant_millimes)}
              detail={t("licences", { n: f.licences_payantes.nombre })}
            />
            <Indicateur libelle={t("part_archiveurs")} valeur={fo.prix(f.part_archiveurs_millimes)} detail={t("part_archiveurs_aide")} />
            <Indicateur libelle={t("part_eterna")} valeur={fo.prix(f.part_eterna_millimes)} detail={t("part_eterna_aide")} />
            <Indicateur
              libelle={t("remboursements")}
              valeur={fo.prix(f.remboursements.montant_millimes)}
              detail={t("remboursees", { n: f.remboursements.nombre })}
            />
          </div>

          <section aria-labelledby="titre-virements">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="titre-virements" className="text-h2 font-semibold">
                {t("virements_du", { date: ta.premierDuMoisSuivant(f.periode) })}
              </h2>
              <Bouton onClick={lancerVirements} disabled={lancement.occupe || prets === 0}>
                {lancement.occupe ? t("lancement") : t("lancer")}
              </Bouton>
            </div>
            {f.mode_demo && (
              <p className="mt-2 text-petit text-secondaire">{t("mode_demo")}</p>
            )}
            {lancement.message && (
              <p role="status" className="mt-2 text-petit text-encre">
                {lancement.message}
              </p>
            )}
            {f.virements.length === 0 ? (
              <p className="mt-4 text-corps text-secondaire">{t("rien_a_verser")}</p>
            ) : (
              <table className="mt-4 w-full text-start">
                <thead>
                  <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.archiveur")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.licences")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.montant")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.compte")}</th>
                    <th scope="col" className="py-2 font-normal">{t("colonnes.statut")}</th>
                  </tr>
                </thead>
                <tbody>
                  {f.virements.map((v) => (
                    <tr key={v.archiveur_id} className="border-b border-bordure">
                      <td className="py-3 pe-4 text-corps">{v.archiveur}</td>
                      <td className="py-3 pe-4 text-corps">{fo.nombre(v.licences)}</td>
                      <td className="py-3 pe-4 text-corps">{fo.prix(v.montant_millimes)}</td>
                      <td className="py-3 pe-4 text-corps">{v.rib_fin ? t("rib_fin", { fin: v.rib_fin }) : t("aucun_compte")}</td>
                      <td className="py-3">
                        {v.statut === "verse" ? (
                          <Badge etat="valide">{t("statuts.verse")}</Badge>
                        ) : v.statut === "pret" ? (
                          <Badge etat="valide">{t("statuts.pret")}</Badge>
                        ) : (
                          <Badge etat="bloque">{t("statuts.compte_manquant")}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="titre-remboursements">
            <h2 id="titre-remboursements" className="text-h2 font-semibold">
              {t("remboursements")}
            </h2>
            <p className="mt-1 text-petit text-secondaire">{t("remboursements_aide")}</p>
            {f.remboursements_lignes.length === 0 ? (
              <p className="mt-4 text-corps text-secondaire">{t("aucun_remboursement")}</p>
            ) : (
              <table className="mt-4 w-full text-start">
                <thead>
                  <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.acheteur")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.sequence")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.montant")}</th>
                    <th scope="col" className="py-2 font-normal">{t("colonnes.raison")}</th>
                  </tr>
                </thead>
                <tbody>
                  {f.remboursements_lignes.map((r) => (
                    <tr key={r.licence} className="border-b border-bordure">
                      <td className="py-3 pe-4 text-corps">{r.acheteur}</td>
                      <td className="py-3 pe-4 text-corps">{r.sequence ?? t("sans_titre")}</td>
                      <td className="py-3 pe-4 text-corps">{fo.prix(r.montant_millimes)}</td>
                      <td className="py-3 text-petit text-secondaire">{r.raison === RAISON_RETRAIT ? t("raison_retrait") : r.raison}</td>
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

function Indicateur({ libelle, valeur, detail }: { libelle: string; valeur: string; detail: string }) {
  return (
    <div className="rounded-xl border border-bordure bg-surface p-6">
      <p className="font-narrow text-meta text-secondaire">{libelle}</p>
      <p className="mt-2 text-h1 font-semibold">{valeur}</p>
      <p className="mt-2 text-petit text-secondaire">{detail}</p>
    </div>
  );
}
