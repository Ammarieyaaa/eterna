"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { message } from "@/components/Parametres";
import type { ArchiveurAdmin } from "@/lib/admin";
import { api } from "@/lib/api";
import { useFormats } from "@/lib/formats";

type Liste = { a_verifier: ArchiveurAdmin[]; traites: ArchiveurAdmin[] };

/** « 18 nov. », ou « Jamais » sans date. */
function useDate() {
  const t = useTranslations("admin_archiveurs");
  const f = useFormats();
  return (iso: string | null): string => (iso ? f.date(iso, { day: "numeric", month: "short" }) : t("jamais"));
}

/** D3 · Un archiveur ne publie rien tant que son compte n'est pas vérifié par l'équipe. */
export function PageArchiveursClient() {
  const t = useTranslations("admin_archiveurs");
  const f = useFormats();
  const date = useDate();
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
        <h1 className="text-h1 font-semibold">{t("titre")}</h1>
        <p className="mt-2 text-corps text-secondaire">{t("intro")}</p>
      </div>
      {erreur && <EtatEcran etat="erreur" message={t("erreur")} reessayer={charger} />}
      {!erreur && !liste && <EtatEcran etat="chargement" />}
      {liste && (
        <>
          <section aria-labelledby="titre-a-verifier">
            <h2 id="titre-a-verifier" className="text-h2 font-semibold">
              {t("a_verifier")}
            </h2>
            {liste.a_verifier.length === 0 ? (
              <p className="mt-3 text-corps text-secondaire">{t("aucun_a_verifier")}</p>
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
              {t("verifies_recemment")}
            </h2>
            {liste.traites.length === 0 ? (
              <p className="mt-3 text-corps text-secondaire">{t("aucun_verifie")}</p>
            ) : (
              <table className="mt-3 w-full text-start">
                <thead>
                  <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.organisation")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.verifie_le")}</th>
                    <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.par")}</th>
                    <th scope="col" className="py-2 font-normal">{t("colonnes.statut")}</th>
                  </tr>
                </thead>
                <tbody>
                  {liste.traites.map((a) => (
                    <tr key={a.id} className="border-b border-bordure">
                      <td className="py-3 pe-4">
                        <p className="text-corps font-medium">{a.organisation ?? a.nom}</p>
                        <p className="font-narrow text-meta text-secondaire">
                          {f.liste([a.nom, t("archives", { n: a.archives })])}
                        </p>
                      </td>
                      <td className="py-3 pe-4 text-corps">{date(a.verifie_le)}</td>
                      <td className="py-3 pe-4 text-corps">{a.verifie_par ?? t("compte_existant")}</td>
                      <td className="py-3">
                        {a.statut === "verifie" ? (
                          <Badge etat="valide">{t("verifie")}</Badge>
                        ) : (
                          <span className="flex flex-col gap-1">
                            <Badge etat="bloque">{t("refuse")}</Badge>
                            {a.motif && (
                              <span dir="auto" className="text-petit text-secondaire">
                                {a.motif}
                              </span>
                            )}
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
  const t = useTranslations("admin_archiveurs");
  const date = useDate();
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
      setErreur(message(e, t("decision_echec")));
      setOccupe(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-[200px] flex-1">
          <p className="text-corps font-medium">{a.organisation ?? a.nom}</p>
          <p className="font-narrow text-meta text-secondaire">
            {a.nom} · <span dir="ltr">{a.email}</span> · {t("inscrit_le", { date: date(a.cree_le) })}
          </p>
        </div>
        {a.document ? (
          <a href={a.document} target="_blank" rel="noreferrer" className="text-petit text-encre underline">
            {t("voir_document")}
          </a>
        ) : (
          <span className="text-petit text-secondaire">{t("aucun_document")}</span>
        )}
        <Badge etat="non-relu">{t("a_verifier")}</Badge>
        <Bouton variante="secondaire" taille="petit" onClick={() => setRefus(true)} disabled={occupe}>
          {t("refuser")}
        </Bouton>
        <Bouton taille="petit" onClick={() => decider("valider")} disabled={occupe}>
          {t("valider")}
          <span className="sr-only">{t("pour_sr", { nom: a.organisation ?? a.nom })}</span>
        </Bouton>
      </div>
      {refus && (
        <div className="flex flex-col gap-2 rounded-xl bg-surface p-4">
          <label htmlFor={`motif-${a.id}`} className="text-petit font-medium text-encre">
            {t("motif_refus")}
          </label>
          <textarea
            id={`motif-${a.id}`}
            dir="auto"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            rows={2}
            maxLength={500}
            className={`${classesSaisie} h-auto py-2`}
          />
          <div className="flex gap-3">
            <Bouton taille="petit" onClick={() => decider("refuser")} disabled={occupe || !motif.trim()}>
              {t("confirmer_refus")}
            </Bouton>
            <Bouton variante="secondaire" taille="petit" onClick={() => setRefus(false)}>
              {t("annuler")}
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
