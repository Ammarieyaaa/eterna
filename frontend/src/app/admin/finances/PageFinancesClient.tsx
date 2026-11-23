"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { moisLong, premierDuMoisSuivant, type Finances } from "@/lib/admin";
import { api, BASE_API } from "@/lib/api";
import { formaterPrix } from "@/lib/recherche";

/** D5 · Licences payantes du mois, parts 70/30, virements des archiveurs, remboursements. */
export function PageFinancesClient() {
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
      setLancement({
        occupe: false,
        message: `${r.virements} virement${r.virements > 1 ? "s" : ""} enregistré${r.virements > 1 ? "s" : ""} (simulés : aucun argent ne bouge en démo).`,
      });
      charger();
    } catch {
      setLancement({ occupe: false, message: "Les virements n'ont pas pu être lancés. Réessayez." });
    }
  }

  const prets = f?.virements.filter((v) => v.statut === "pret").length ?? 0;

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-h1 font-semibold">Finances</h1>
          {f && <p className="mt-1 text-corps text-secondaire first-letter:uppercase">{moisLong(f.periode)}</p>}
        </div>
        {f && (
          <a
            href={`${BASE_API}/admin/finances.csv?periode=${f.periode}`}
            download
            className="inline-flex h-12 items-center rounded-full border border-bordure-forte px-6 text-corps font-medium text-encre hover:bg-surface"
          >
            Exporter le relevé
          </a>
        )}
      </div>
      {erreur && <EtatEcran etat="erreur" message="Les finances n'ont pas pu être chargées." reessayer={charger} />}
      {!erreur && !f && <EtatEcran etat="chargement" />}
      {f && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Indicateur
              libelle="Licences payantes"
              valeur={formaterPrix(f.licences_payantes.montant_millimes)}
              detail={`${f.licences_payantes.nombre} licence${f.licences_payantes.nombre > 1 ? "s" : ""}`}
            />
            <Indicateur libelle="Part des archiveurs" valeur={formaterPrix(f.part_archiveurs_millimes)} detail="70 %, versée le 1er du mois" />
            <Indicateur libelle="Part Eterna" valeur={formaterPrix(f.part_eterna_millimes)} detail="30 %" />
            <Indicateur
              libelle="Remboursements"
              valeur={formaterPrix(f.remboursements.montant_millimes)}
              detail={`${f.remboursements.nombre} licence${f.remboursements.nombre > 1 ? "s" : ""} remboursée${f.remboursements.nombre > 1 ? "s" : ""}`}
            />
          </div>

          <section aria-labelledby="titre-virements">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="titre-virements" className="text-h2 font-semibold">
                Virements du {premierDuMoisSuivant(f.periode)}
              </h2>
              <Bouton onClick={lancerVirements} disabled={lancement.occupe || prets === 0}>
                {lancement.occupe ? "Lancement…" : "Lancer les virements"}
              </Bouton>
            </div>
            {f.mode_demo && (
              <p className="mt-2 text-petit text-secondaire">Mode démo : les virements sont enregistrés et inscrits au journal, sans argent réel.</p>
            )}
            {lancement.message && (
              <p role="status" className="mt-2 text-petit text-encre">
                {lancement.message}
              </p>
            )}
            {f.virements.length === 0 ? (
              <p className="mt-4 text-corps text-secondaire">Aucune licence payante ce mois-ci : rien à verser.</p>
            ) : (
              <table className="mt-4 w-full text-start">
                <thead>
                  <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                    <th scope="col" className="py-2 pe-4 font-normal">Archiveur</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Licences</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Montant</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Compte</th>
                    <th scope="col" className="py-2 font-normal">Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {f.virements.map((v) => (
                    <tr key={v.archiveur_id} className="border-b border-bordure">
                      <td className="py-3 pe-4 text-corps">{v.archiveur}</td>
                      <td className="py-3 pe-4 text-corps">{v.licences}</td>
                      <td className="py-3 pe-4 text-corps">{formaterPrix(v.montant_millimes)}</td>
                      <td className="py-3 pe-4 text-corps">{v.rib_fin ? `RIB se terminant par ${v.rib_fin}` : "Aucun compte enregistré"}</td>
                      <td className="py-3">
                        {v.statut === "verse" ? (
                          <Badge etat="valide">Versé</Badge>
                        ) : v.statut === "pret" ? (
                          <Badge etat="valide">Prêt</Badge>
                        ) : (
                          <Badge etat="bloque">Compte manquant</Badge>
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
              Remboursements
            </h2>
            <p className="mt-1 text-petit text-secondaire">
              Une séquence retirée après une demande de retrait rembourse ses licences en cours (simulé en démo).
            </p>
            {f.remboursements_lignes.length === 0 ? (
              <p className="mt-4 text-corps text-secondaire">Aucun remboursement ce mois-ci.</p>
            ) : (
              <table className="mt-4 w-full text-start">
                <thead>
                  <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                    <th scope="col" className="py-2 pe-4 font-normal">Acheteur</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Séquence</th>
                    <th scope="col" className="py-2 pe-4 font-normal">Montant</th>
                    <th scope="col" className="py-2 font-normal">Raison</th>
                  </tr>
                </thead>
                <tbody>
                  {f.remboursements_lignes.map((r) => (
                    <tr key={r.licence} className="border-b border-bordure">
                      <td className="py-3 pe-4 text-corps">{r.acheteur}</td>
                      <td className="py-3 pe-4 text-corps">{r.sequence ?? "Séquence"}</td>
                      <td className="py-3 pe-4 text-corps">{formaterPrix(r.montant_millimes)}</td>
                      <td className="py-3 text-petit text-secondaire">{r.raison}</td>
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
