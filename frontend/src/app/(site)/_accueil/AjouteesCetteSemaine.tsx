"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EtatEcran } from "@/components/EtatEcran";
import { Resultat } from "@/components/Resultat";
import { api } from "@/lib/api";
import type { ResultatRecherche } from "@/lib/recherche";

type Etat =
  | { etat: "chargement" }
  | { etat: "pret"; sequences: ResultatRecherche[]; sansImage: number }
  | { etat: "erreur"; message: string };

/**
 * « Ajoutées cette semaine » (B1) : les 3 dernières séquences publiées qui ont une image,
 * comme la bande de pellicule au-dessus. Les autres restent trouvables par la recherche.
 * L'API ne renvoie que des séquences visibles (règle 1 : droits inconnus = séquence bloquée).
 */
export function AjouteesCetteSemaine({ connecte, className }: { connecte: boolean; className?: string }) {
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [favoris, setFavoris] = useState<Set<string>>(new Set());
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    api
      .lire<ResultatRecherche[]>("/recherche/recentes?limite=12")
      .then((liste) => {
        if (annule) return;
        const avecImage = liste.filter((s) => s.vignette);
        setEtat({ etat: "pret", sequences: avecImage.slice(0, 3), sansImage: liste.length - avecImage.length });
      })
      .catch((e: unknown) => {
        if (annule) return;
        setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [essai]);

  useEffect(() => {
    if (!connecte) return;
    api
      .lire<string[]>("/favoris")
      .then((ids) => setFavoris(new Set(ids)))
      .catch(() => setFavoris(new Set()));
  }, [connecte]);

  return (
    <section aria-labelledby="titre-recentes" className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="titre-recentes" className="text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[48px]">
          Ajoutées cette semaine
        </h2>
        <Link href="/recherche?q=archives" className="lien-trace shrink-0 whitespace-nowrap rounded-sm text-corps text-encre">
          Tout voir
        </Link>
      </div>

      <div className="mt-10" aria-busy={etat.etat === "chargement"}>
        {etat.etat === "chargement" && <BlocsGris />}
        {etat.etat === "erreur" && (
          <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />
        )}
        {etat.etat === "pret" && etat.sequences.length === 0 && (
          <EtatEcran
            etat="vide"
            message={
              etat.sansImage > 0
                ? "Les dernières séquences publiées n'ont pas encore d'image. Retrouvez-les avec « Tout voir »."
                : "Aucune séquence publiée pour l'instant. Les archives apparaissent ici dès que leur archiveur les a vérifiées et signées."
            }
          />
        )}
        {etat.etat === "pret" &&
          etat.sequences.map((sequence) => (
            <Resultat
              key={sequence.id}
              resultat={sequence}
              connecte={connecte}
              favori={favoris.has(sequence.id)}
              retour="/"
            />
          ))}
      </div>
    </section>
  );
}

/** Chargement : trois lignes grises à la place des séquences. */
function BlocsGris() {
  return (
    <div role="status" aria-label="Chargement des séquences">
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid grid-cols-[120px_1fr] gap-5 border-b border-bordure py-5 sm:grid-cols-[170px_1fr]">
          <div className="aspect-[16/9] rounded-md bg-surface" />
          <div className="flex flex-col gap-3 pt-1">
            <div className="h-5 w-1/3 rounded bg-surface" />
            <div className="h-4 w-1/2 rounded bg-surface" />
            <div className="h-4 w-2/3 rounded bg-surface" />
          </div>
        </div>
      ))}
    </div>
  );
}
