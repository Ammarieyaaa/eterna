"use client";

import { ShieldCheck, ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { CATEGORIES_JOURNAL, useTextesAdmin, type LigneJournal } from "@/lib/admin";
import { api, BASE_API } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";

type Page = { page: number; suite: boolean; chaine_intacte: boolean; lignes: LigneJournal[] };

/** Détails courts et utiles (motif, montant…), jamais d'empreinte brute. */
function useResumeDetails() {
  const t = useTranslations("admin_journal.details");
  const f = useFormats();
  return (details: Record<string, unknown>): string | null => {
    const morceaux: string[] = [];
    if (typeof details.motif === "string" && details.motif) morceaux.push(t("motif", { motif: details.motif }));
    if (typeof details.titre === "string") morceaux.push(details.titre);
    if (typeof details.montant_millimes === "number") morceaux.push(f.prix(details.montant_millimes));
    if (typeof details.virements === "number") morceaux.push(t("virements", { n: details.virements }));
    if (typeof details.lignes === "number") morceaux.push(t("lignes", { n: details.lignes }));
    return morceaux.length ? morceaux.join(" · ") : null;
  };
}

/** Qui a agi : l'IA, le public, le système (traduits), sinon l'identifiant tel quel. */
const ACTEURS = ["ia", "public", "systeme"] as const;

/** D6 · Chaque signature, licence, décision et connexion de l'équipe, avec la date et l'heure. */
export function PageJournalClient() {
  const t = useTranslations("admin_journal");
  const ta = useTextesAdmin();
  const resumeDetails = useResumeDetails();
  const acteur = (valeur: string) =>
    (ACTEURS as readonly string[]).includes(valeur) ? t(`acteurs.${valeur as (typeof ACTEURS)[number]}`) : valeur;
  const [categorie, setCategorie] = useState("");
  const [pages, setPages] = useState<Page[]>([]);
  const [etat, setEtat] = useState<"chargement" | "pret" | "erreur">("chargement");
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat("chargement");
    setPages([]);
    api
      .lire<Page>(`/admin/journal/lignes?page=1${categorie ? `&categorie=${categorie}` : ""}`)
      .then((p) => {
        if (annule) return;
        setPages([p]);
        setEtat("pret");
      })
      .catch(() => !annule && setEtat("erreur"));
    return () => {
      annule = true;
    };
  }, [categorie, essai]);

  async function suite() {
    const derniere = pages[pages.length - 1];
    if (!derniere) return;
    const p = await api.lire<Page>(`/admin/journal/lignes?page=${derniere.page + 1}${categorie ? `&categorie=${categorie}` : ""}`);
    setPages((avant) => [...avant, p]);
  }

  const lignes = pages.flatMap((p) => p.lignes);
  const intacte = pages[0]?.chaine_intacte;

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[760px]">
          <h1 className="text-h1 font-semibold">{t("titre")}</h1>
          <p className="mt-2 text-corps text-secondaire">{t("intro")}</p>
        </div>
        <a
          href={`${BASE_API}/admin/journal.csv${categorie ? `?categorie=${categorie}` : ""}`}
          download
          className="inline-flex h-12 items-center rounded-full border border-bordure-forte px-6 text-corps font-medium text-encre hover:bg-surface"
        >
          {t("exporter")}
        </a>
      </div>

      <div role="group" aria-label={t("filtrer")} className="flex flex-wrap gap-2">
        {CATEGORIES_JOURNAL.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={categorie === c}
            onClick={() => setCategorie(c)}
            className={cx(
              "h-10 rounded-full px-4 text-petit font-medium",
              categorie === c ? "bg-encre text-inverse" : "bg-surface text-encre hover:bg-sureleve",
            )}
          >
            {ta.categorie(c)}
          </button>
        ))}
      </div>

      {intacte !== undefined && (
        <p className={cx("flex items-center gap-2 text-petit", intacte ? "text-succes" : "text-erreur")}>
          {intacte ? (
            <ShieldCheck aria-hidden="true" className="size-4" strokeWidth={1.75} />
          ) : (
            <ShieldAlert aria-hidden="true" className="size-4" strokeWidth={1.75} />
          )}
          {intacte ? t("chaine_intacte") : t("chaine_rompue")}
        </p>
      )}

      {etat === "erreur" && <EtatEcran etat="erreur" message={t("erreur")} reessayer={() => setEssai((n) => n + 1)} />}
      {etat === "chargement" && <EtatEcran etat="chargement" />}
      {etat === "pret" && lignes.length === 0 && <EtatEcran etat="vide" message={t("vide")} />}
      {etat === "pret" && lignes.length > 0 && (
        <table className="w-full text-start">
          <thead>
            <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
              <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.date")}</th>
              <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.evenement")}</th>
              <th scope="col" className="py-2 font-normal">{t("colonnes.par")}</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => {
              const detail = resumeDetails(l.details ?? {});
              return (
                <tr key={l.id} className="border-b border-bordure align-top">
                  <td className="py-3 pe-4 font-narrow text-meta whitespace-nowrap text-secondaire">{ta.dateHeure(l.horodatage)}</td>
                  <td className="py-3 pe-4 text-corps">
                    {ta.action(l.action)}
                    {detail && (
                      <p dir="auto" className="text-petit text-secondaire">
                        {detail}
                      </p>
                    )}
                  </td>
                  <td className="py-3 text-corps">{acteur(l.acteur)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {pages[pages.length - 1]?.suite && (
        <div>
          <Bouton variante="secondaire" onClick={suite}>
            {t("plus_anciens")}
          </Bouton>
        </div>
      )}
    </div>
  );
}
