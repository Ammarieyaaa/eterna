"use client";

import { ShieldCheck, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { CATEGORIES_JOURNAL, dateHeure, libelleAction, type LigneJournal } from "@/lib/admin";
import { api, BASE_API } from "@/lib/api";
import { cx } from "@/lib/classes";

type Page = { page: number; suite: boolean; chaine_intacte: boolean; lignes: LigneJournal[] };

/** Détails courts et utiles (motif, montant…), jamais d'empreinte brute. */
function resumeDetails(details: Record<string, unknown>): string | null {
  const morceaux: string[] = [];
  if (typeof details.motif === "string" && details.motif) morceaux.push(`Motif : ${details.motif}`);
  if (typeof details.titre === "string") morceaux.push(details.titre);
  if (typeof details.montant_millimes === "number") morceaux.push(`${details.montant_millimes / 1000} DT`);
  if (typeof details.virements === "number") morceaux.push(`${details.virements} virement(s)`);
  if (typeof details.lignes === "number") morceaux.push(`${details.lignes} lignes`);
  return morceaux.length ? morceaux.join(" · ") : null;
}

/** D6 · Chaque signature, licence, décision et connexion de l'équipe, avec la date et l'heure. */
export function PageJournalClient() {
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
          <h1 className="text-h1 font-semibold">Journal</h1>
          <p className="mt-2 text-corps text-secondaire">
            Chaque signature, chaque licence et chaque décision de l&apos;équipe, avec la date et l&apos;heure. Ce journal ne
            peut pas être modifié.
          </p>
        </div>
        <a
          href={`${BASE_API}/admin/journal.csv${categorie ? `?categorie=${categorie}` : ""}`}
          download
          className="inline-flex h-12 items-center rounded-full border border-bordure-forte px-6 text-corps font-medium text-encre hover:bg-surface"
        >
          Exporter
        </a>
      </div>

      <div role="group" aria-label="Filtrer le journal" className="flex flex-wrap gap-2">
        {CATEGORIES_JOURNAL.map((c) => (
          <button
            key={c.valeur}
            type="button"
            aria-pressed={categorie === c.valeur}
            onClick={() => setCategorie(c.valeur)}
            className={cx(
              "h-10 rounded-full px-4 text-petit font-medium",
              categorie === c.valeur ? "bg-encre text-inverse" : "bg-surface text-encre hover:bg-sureleve",
            )}
          >
            {c.libelle}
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
          {intacte
            ? "Chaîne d'empreintes vérifiée : aucune ligne n'a été modifiée ni supprimée."
            : "Alerte : la chaîne d'empreintes est rompue. Une ligne a été modifiée en dehors de l'application."}
        </p>
      )}

      {etat === "erreur" && <EtatEcran etat="erreur" message="Le journal n'a pas pu être chargé." reessayer={() => setEssai((n) => n + 1)} />}
      {etat === "chargement" && <EtatEcran etat="chargement" />}
      {etat === "pret" && lignes.length === 0 && <EtatEcran etat="vide" message="Aucun événement dans cette catégorie." />}
      {etat === "pret" && lignes.length > 0 && (
        <table className="w-full text-start">
          <thead>
            <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
              <th scope="col" className="py-2 pe-4 font-normal">Date et heure</th>
              <th scope="col" className="py-2 pe-4 font-normal">Événement</th>
              <th scope="col" className="py-2 font-normal">Par</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => {
              const detail = resumeDetails(l.details ?? {});
              return (
                <tr key={l.id} className="border-b border-bordure align-top">
                  <td className="py-3 pe-4 font-narrow text-meta whitespace-nowrap text-secondaire">{dateHeure(l.horodatage)}</td>
                  <td className="py-3 pe-4 text-corps">
                    {libelleAction(l.action)}
                    {detail && <p className="text-petit text-secondaire">{detail}</p>}
                  </td>
                  <td className="py-3 text-corps">{l.acteur}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {pages[pages.length - 1]?.suite && (
        <div>
          <Bouton variante="secondaire" onClick={suite}>
            Afficher les événements plus anciens
          </Bouton>
        </div>
      )}
    </div>
  );
}
