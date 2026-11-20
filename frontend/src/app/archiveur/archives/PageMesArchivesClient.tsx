"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/Badge";
import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { Tableau, type Colonne } from "@/components/Tableau";
import { ErreurApi, requete } from "@/lib/api";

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

/** Formate une date ISO en français (ex. 18 nov. 2026). */
export function formaterDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch {
    return iso;
  }
}

/** Formate une durée en secondes (ex. 12 min 30 s ou 45 s). */
export function formaterDuree(secondes?: number | null): string {
  if (secondes === undefined || secondes === null || isNaN(secondes)) return "Inconnue";
  const sec = Math.round(secondes);
  if (sec < 60) return `${sec} s`;
  const min = Math.floor(sec / 60);
  const reste = sec % 60;
  return reste > 0 ? `${min} min ${reste} s` : `${min} min`;
}

/** Formate les revenus en dinars tunisiens (1 DT = 1000 millimes). */
export function formaterRevenus(millimes?: number | null): string {
  if (!millimes || millimes <= 0) return "0 DT";
  const dt = millimes / 1000;
  return `${dt.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} DT`;
}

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

/** Libellé du lien d'action selon le statut. */
export function libelleAction(statut: string): string {
  switch (statut) {
    case "depose":
    case "en_preparation":
      return "Suivre";
    case "a_verifier":
      return "Vérifier";
    case "publiee":
      return "Voir";
    case "bloquee":
      return "Consulter";
    default:
      return "Ouvrir";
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
        setMessageErreur("Impossible de charger vos archives pour le moment.");
      }
      setEtat("erreur");
    }
  }, []);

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
      titre: "Titre",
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
              {[archive.lieu, archive.annee].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      ),
    },
    {
      cle: "cree_le",
      titre: "Date de dépôt",
      rendu: (archive) => (
        <span className="text-secondaire">{formaterDate(archive.cree_le)}</span>
      ),
    },
    {
      cle: "duree_s",
      titre: "Durée",
      rendu: (archive) => (
        <span className="text-secondaire">{formaterDuree(archive.duree_s)}</span>
      ),
    },
    {
      cle: "statut",
      titre: "Statut",
      rendu: (archive) => {
        if (archive.statut === "a_verifier") {
          return <Badge etat="non-relu">À vérifier</Badge>;
        }
        if (archive.statut === "publiee") {
          return <Badge etat="valide">Publiée</Badge>;
        }
        if (archive.statut === "bloquee") {
          return (
            <div className="flex flex-col items-start gap-0.5">
              <Badge etat="bloque">Bloquée</Badge>
              <span className="text-legende text-erreur">
                {archive.motif_blocage ?? "accord manquant"}
              </span>
            </div>
          );
        }
        return <Badge etat="en-traitement">En préparation</Badge>;
      },
    },
    {
      cle: "licences_vendues",
      titre: "Licences",
      alignement: "droite",
      rendu: (archive) => archive.licences_vendues ?? 0,
    },
    {
      cle: "revenus_millimes",
      titre: "Revenus",
      alignement: "droite",
      rendu: (archive) => (
        <span className="font-medium text-encre">{formaterRevenus(archive.revenus_millimes)}</span>
      ),
    },
    {
      cle: "actions",
      titre: "Action",
      titreMasque: true,
      alignement: "droite",
      rendu: (archive) => (
        <Link
          href={lienArchive(archive)}
          aria-label={`${libelleAction(archive.statut)} l'archive « ${archive.titre} »`}
          className="inline-flex items-center text-petit font-medium text-encre hover:underline"
        >
          {libelleAction(archive.statut)} →
        </Link>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* En-tête de la page */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 font-semibold text-encre">Mes archives</h1>
          <p className="mt-1 text-corps text-secondaire">
            Consultez vos archives déposées, suivez leur état et gérez leur validation.
          </p>
        </div>
        <LienBouton href="/archiveur/deposer">Déposer une archive</LienBouton>
      </div>

      {/* Barre de recherche locale */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <form onSubmit={surSoumettreRecherche} role="search" className="w-full max-w-md">
          <div className="flex items-center gap-3 rounded-full bg-surface px-4 py-2 border border-bordure focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-encre">
            <Search aria-hidden="true" className="size-5 shrink-0 text-secondaire" strokeWidth={1.75} />
            <label htmlFor="recherche-mes-archives" className="sr-only">
              Rechercher dans mes archives
            </label>
            <input
              id="recherche-mes-archives"
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher par titre, lieu..."
              className="min-w-0 flex-1 bg-transparent text-petit text-encre placeholder:text-secondaire focus:outline-none"
            />
            {recherche && (
              <button
                type="button"
                onClick={effacerRecherche}
                className="text-petit text-secondaire hover:text-encre font-medium"
              >
                Effacer
              </button>
            )}
          </div>
        </form>

        {queryParam && (
          <div className="flex items-center gap-2 text-petit text-secondaire">
            <span>
              Résultats pour « <strong className="text-encre">{queryParam}</strong> » ({archives.length})
            </span>
            <span>·</span>
            <button
              type="button"
              onClick={effacerRecherche}
              className="font-medium text-encre hover:underline"
            >
              Afficher toutes les archives
            </button>
          </div>
        )}
      </div>

      {/* États de chargement, erreur, vide ou tableau */}
      {etat === "chargement" && <SqueletteMesArchives />}

      {etat === "erreur" && (
        <EtatEcran
          etat="erreur"
          message={messageErreur ?? "Impossible de charger vos archives."}
          reessayer={() => chargerArchives(queryParam)}
        />
      )}

      {etat === "ok" && archives.length === 0 && (
        queryParam ? (
          <EtatEcran
            etat="vide"
            message={`Aucune archive ne correspond à votre recherche « ${queryParam} ».`}
            action={
              <button
                type="button"
                onClick={effacerRecherche}
                className="inline-flex items-center justify-center rounded-full border border-bordure-forte bg-fond px-4 py-2 text-petit font-medium text-encre hover:bg-surface"
              >
                Effacer la recherche
              </button>
            }
          />
        ) : (
          <EtatEcran
            etat="vide"
            message="Vous n'avez pas encore déposé d'archive."
            action={<LienBouton href="/archiveur/deposer">Déposer une première archive</LienBouton>}
          />
        )
      )}

      {etat === "ok" && archives.length > 0 && (
        <div className="rounded-xl border border-bordure bg-fond p-4 lg:p-6">
          <Tableau<ArchiveResume>
            colonnes={colonnes}
            lignes={archives}
            cleLigne={(a) => a.id}
            legende="Liste de mes archives déposées"
          />
        </div>
      )}
    </div>
  );
}
