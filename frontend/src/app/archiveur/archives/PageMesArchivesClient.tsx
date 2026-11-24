"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/Badge";
import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { Tableau, type Colonne } from "@/components/Tableau";
import { ErreurApi, requete } from "@/lib/api";
import { useFormats } from "@/lib/formats";
import { useMotifBlocage } from "@/lib/verification";

export type ArchiveResume = {
  id: string;
  titre: string;
  annee?: number | null;
  lieu?: string | null;
  langues: string[];
  description?: string | null;
  statut: "depose" | "en_preparation" | "a_verifier" | "publiee" | "bloquee" | string;
  duree_s?: number | null;
  empreinte_sha256: string;
  options_ia: Record<string, unknown>;
  droits_detenus: boolean;
  accord_personnes: boolean;
  cree_le: string;
  licences_vendues?: number;
  revenus_millimes?: number;
  motif_blocage?: string | null;
};

/** Détermine l'URL de redirection en fonction du statut de l'archive. */
export function lienArchive(archive: ArchiveResume): string {
  switch (archive.statut) {
    case "depose":
    case "en_preparation":
      return `/archiveur/archives/${archive.id}/preparation`;
    case "a_verifier":
      return `/archiveur/archives/${archive.id}/verifier/sequences`;
    case "publiee":
      return `/archiveur/archives/${archive.id}/publiee`;
    case "bloquee":
    default:
      return `/archiveur/archives/${archive.id}/verifier/sequences`;
  }
}

/** Action proposée selon le statut (clé de « mes_archives.actions »). */
export function cleAction(statut: string): "suivre" | "verifier" | "voir" | "consulter" | "ouvrir" {
  switch (statut) {
    case "depose":
    case "en_preparation":
      return "suivre";
    case "a_verifier":
      return "verifier";
    case "publiee":
      return "voir";
    case "bloquee":
      return "consulter";
    default:
      return "ouvrir";
  }
}

/** Squelette de chargement en blocs gris animés. */
export function SqueletteMesArchives() {
  return (
    <div className="flex flex-col gap-8 animate-pulse" aria-hidden="true">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-9 w-48 rounded bg-sureleve" />
          <div className="h-5 w-80 rounded bg-sureleve/60" />
        </div>
        <div className="h-10 w-44 rounded-full bg-sureleve" />
      </div>

      <div className="h-10 max-w-md rounded-full bg-sureleve/60" />

      <div className="space-y-4">
        <div className="h-8 rounded bg-sureleve/40" />
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center justify-between border-t border-bordure py-4">
            <div className="space-y-2">
              <div className="h-5 w-56 rounded bg-sureleve" />
              <div className="h-4 w-32 rounded bg-sureleve/60" />
            </div>
            <div className="h-4 w-24 rounded bg-sureleve/60" />
            <div className="h-4 w-16 rounded bg-sureleve/60" />
            <div className="h-6 w-24 rounded-full bg-sureleve" />
            <div className="h-4 w-12 rounded bg-sureleve/60" />
            <div className="h-4 w-16 rounded bg-sureleve/60" />
            <div className="h-4 w-16 rounded bg-sureleve/80" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageMesArchivesClient() {
  const t = useTranslations("mes_archives");
  const f = useFormats();
  const motif = useMotifBlocage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryParam = searchParams.get("q") ?? "";

  const [recherche, setRecherche] = useState(queryParam);
  const [archives, setArchives] = useState<ArchiveResume[]>([]);
  const [etat, setEtat] = useState<"chargement" | "ok" | "erreur">("chargement");
  const [messageErreur, setMessageErreur] = useState<string | null>(null);

  // Synchronise le champ si l'URL change (ex. via barre de recherche de l'en-tête)
  useEffect(() => {
    setRecherche(queryParam);
  }, [queryParam]);

  const chargerArchives = useCallback(async (terme: string) => {
    setEtat("chargement");
    setMessageErreur(null);
    try {
      const qs = terme.trim() ? `?q=${encodeURIComponent(terme.trim())}` : "";
      const donnees = await requete<ArchiveResume[]>(`/archives${qs}`);
      setArchives(donnees);
      setEtat("ok");
    } catch (err) {
      if (err instanceof ErreurApi) {
        setMessageErreur(err.message);
      } else {
        setMessageErreur(t("erreur"));
      }
      setEtat("erreur");
    }
  }, [t]);

  useEffect(() => {
    void chargerArchives(queryParam);
  }, [queryParam, chargerArchives]);

  function surSoumettreRecherche(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (recherche.trim()) {
      params.set("q", recherche.trim());
    } else {
      params.delete("q");
    }
    const destination = params.toString() ? `/archiveur/archives?${params.toString()}` : "/archiveur/archives";
    router.push(destination);
  }

  function effacerRecherche() {
    setRecherche("");
    router.push("/archiveur/archives");
  }

  const colonnes: Colonne<ArchiveResume>[] = [
    {
      cle: "titre",
      titre: t("colonnes.titre"),
      rendu: (archive) => (
        <div className="py-1">
          <Link
            href={lienArchive(archive)}
            className="font-medium text-encre hover:underline focus:outline-none focus:ring-2 focus:ring-encre focus:ring-offset-2 rounded"
          >
            {archive.titre}
          </Link>
          {(archive.lieu || archive.annee) && (
            <p className="text-legende text-secondaire">
              {f.liste([archive.lieu, archive.annee])}
            </p>
          )}
        </div>
      ),
    },
    {
      cle: "cree_le",
      titre: t("colonnes.depot"),
      rendu: (archive) => <span className="text-secondaire">{f.dateCourte(archive.cree_le)}</span>,
    },
    {
      cle: "duree_s",
      titre: t("colonnes.duree"),
      rendu: (archive) => (
        <span className="text-secondaire">{archive.duree_s ? f.dureeLongue(archive.duree_s) : t("duree_inconnue")}</span>
      ),
    },
    {
      cle: "statut",
      titre: t("colonnes.statut"),
      rendu: (archive) => {
        if (archive.statut === "a_verifier") {
          return <Badge etat="non-relu">{t("statuts.a_verifier")}</Badge>;
        }
        if (archive.statut === "publiee") {
          return <Badge etat="valide">{t("statuts.publiee")}</Badge>;
        }
        if (archive.statut === "bloquee") {
          return (
            <div className="flex flex-col items-start gap-0.5">
              <Badge etat="bloque">{t("statuts.bloquee")}</Badge>
              <span className="text-legende text-erreur">{motif(archive.motif_blocage ?? "accord manquant")}</span>
            </div>
          );
        }
        return <Badge etat="en-traitement">{t("statuts.en_preparation")}</Badge>;
      },
    },
    {
      cle: "licences_vendues",
      titre: t("colonnes.licences"),
      alignement: "droite",
      rendu: (archive) => f.nombre(archive.licences_vendues ?? 0),
    },
    {
      cle: "revenus_millimes",
      titre: t("colonnes.revenus"),
      alignement: "droite",
      rendu: (archive) => <span className="font-medium text-encre">{f.prix(archive.revenus_millimes ?? 0)}</span>,
    },
    {
      cle: "actions",
      titre: t("colonnes.action"),
      titreMasque: true,
      alignement: "droite",
      rendu: (archive) => (
        <Link
          href={lienArchive(archive)}
          aria-label={t(`actions_aria.${cleAction(archive.statut)}`, { titre: archive.titre })}
          className="inline-flex items-center gap-1 text-petit font-medium text-encre hover:underline"
        >
          {t(`actions.${cleAction(archive.statut)}`)}
          <ArrowRight aria-hidden="true" className="size-4 rtl:-scale-x-100" strokeWidth={1.75} />
        </Link>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* En-tête de la page */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 font-semibold text-encre">{t("titre")}</h1>
          <p className="mt-1 text-corps text-secondaire">{t("intro")}</p>
        </div>
        <LienBouton href="/archiveur/deposer">{t("deposer")}</LienBouton>
      </div>

      {/* Barre de recherche locale */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={surSoumettreRecherche} role="search" className="w-full max-w-md">
          <div className="flex items-center gap-3 rounded-full bg-surface px-4 py-2 border border-bordure focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-encre">
            <Search aria-hidden="true" className="size-5 shrink-0 text-secondaire" strokeWidth={1.75} />
            <label htmlFor="recherche-mes-archives" className="sr-only">
              {t("rechercher")}
            </label>
            <input
              id="recherche-mes-archives"
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder={t("rechercher_placeholder")}
              className="min-w-0 flex-1 bg-transparent text-petit text-encre placeholder:text-secondaire focus:outline-none"
            />
            {recherche && (
              <button
                type="button"
                onClick={effacerRecherche}
                className="text-petit text-secondaire hover:text-encre font-medium"
              >
                {t("effacer")}
              </button>
            )}
          </div>
        </form>

        {queryParam && (
          <div className="flex items-center gap-2 text-petit text-secondaire">
            <span>
              {t.rich("resultats", {
                requete: queryParam,
                n: archives.length,
                fort: (texte) => <strong className="text-encre">{texte}</strong>,
              })}
            </span>
            <span>·</span>
            <button
              type="button"
              onClick={effacerRecherche}
              className="font-medium text-encre hover:underline"
            >
              {t("tout_afficher")}
            </button>
          </div>
        )}
      </div>

      {/* États de chargement, erreur, vide ou tableau */}
      {etat === "chargement" && <SqueletteMesArchives />}

      {etat === "erreur" && (
        <EtatEcran
          etat="erreur"
          message={messageErreur ?? t("erreur")}
          reessayer={() => chargerArchives(queryParam)}
        />
      )}

      {etat === "ok" && archives.length === 0 && (
        queryParam ? (
          <EtatEcran
            etat="vide"
            message={t("aucun_resultat", { requete: queryParam })}
            action={
              <button
                type="button"
                onClick={effacerRecherche}
                className="inline-flex items-center justify-center rounded-full border border-bordure-forte bg-fond px-4 py-2 text-petit font-medium text-encre hover:bg-surface"
              >
                {t("effacer_recherche")}
              </button>
            }
          />
        ) : (
          <EtatEcran
            etat="vide"
            message={t("vide")}
            action={<LienBouton href="/archiveur/deposer">{t("deposer_premiere")}</LienBouton>}
          />
        )
      )}

      {etat === "ok" && archives.length > 0 && (
        <div className="rounded-xl border border-bordure bg-fond p-4 lg:p-6">
          <Tableau<ArchiveResume>
            colonnes={colonnes}
            lignes={archives}
            cleLigne={(a) => a.id}
            legende={t("legende")}
          />
        </div>
      )}
    </div>
  );
}
