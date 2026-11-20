import { ArrowLeft, Check, Film } from "lucide-react";
import Link from "next/link";
import { cx } from "@/lib/classes";

/** Les étapes d'une licence, de la séquence choisie au fichier téléchargé. */
export const ETAPES_PARCOURS = [
  "Licence",
  "Paiement",
  "Licence obtenue",
  "Téléchargement",
] as const;

/**
 * En-tête des pages du parcours créateur (B4 licence, B5 paiement, B7 téléchargement) :
 * un bandeau « écran » sombre, l'image de la séquence dans sa pellicule et l'étape en cours.
 * La vignette est l'image de l'archive elle-même (lien signé court), jamais une illustration.
 */
export function EnTeteParcours({
  retour,
  titre,
  sequence,
  etape,
  children,
}: {
  retour: { href: string; libelle: string };
  titre: string;
  sequence: { titre: string; detail?: string | null; vignette?: string | null };
  /** Étape en cours, de 0 (licence) à 3 (téléchargement). */
  etape: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="zone-sombre bg-ecran text-encre">
      <div className="mx-auto max-w-[1440px] px-6 pt-8 pb-10 lg:px-16">
        <Link
          href={retour.href}
          className="inline-flex items-center gap-2 rounded-sm text-petit text-secondaire hover:text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre"
        >
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {retour.libelle}
        </Link>
        <div className="mt-6 flex flex-col-reverse gap-8 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <h1 className="text-h1 font-semibold">{titre}</h1>
            <p className="mt-3 text-corps text-secondaire">
              {sequence.titre}
              {sequence.detail ? `, ${sequence.detail}` : ""}
            </p>
            {children}
            <ol
              aria-label="Étapes de la licence"
              className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2"
            >
              {ETAPES_PARCOURS.map((libelle, i) => (
                <li key={libelle} className="flex items-center gap-2">
                  <span
                    className={cx(
                      "inline-flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-petit",
                      i === etape
                        ? "bg-accent font-medium text-sur-accent"
                        : i < etape
                          ? "text-encre"
                          : "text-secondaire",
                    )}
                    aria-current={i === etape ? "step" : undefined}
                  >
                    <span
                      aria-hidden="true"
                      className={cx(
                        "grid size-6 place-items-center rounded-full font-narrow text-legende",
                        i === etape
                          ? "bg-sur-accent/20"
                          : i < etape
                            ? "bg-succes/20 text-succes"
                            : "border border-bordure-forte",
                      )}
                    >
                      {i < etape ? (
                        <Check className="size-3.5" strokeWidth={2.25} />
                      ) : (
                        i + 1
                      )}
                    </span>
                    {libelle}
                    {i < etape && <span className="sr-only"> : faite</span>}
                  </span>
                  {i < ETAPES_PARCOURS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="h-px w-5 bg-bordure-forte"
                    />
                  )}
                </li>
              ))}
            </ol>
          </div>
          <CadrePellicule
            vignette={sequence.vignette}
            className="w-full max-w-[300px] shrink-0"
          />
        </div>
      </div>
    </div>
  );
}

/** L'image d'une séquence dans un bout de pellicule (perforations en haut et en bas). */
export function CadrePellicule({
  vignette,
  className,
}: {
  vignette?: string | null;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cx("relative rounded-md bg-[#111] px-2.5 py-4", className)}
    >
      <span className="absolute inset-x-2.5 top-1 h-1.5 rounded-[1px] bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.3)_0_8px,transparent_8px_18px)]" />
      <span className="absolute inset-x-2.5 bottom-1 h-1.5 rounded-[1px] bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.3)_0_8px,transparent_8px_18px)]" />
      <span className="grid aspect-video place-items-center overflow-hidden rounded-sm bg-[#262626]">
        {vignette ? (
          // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
          <img src={vignette} alt="" className="size-full object-cover" />
        ) : (
          <Film className="size-8 text-[#ffffff]/40" strokeWidth={1.25} />
        )}
      </span>
    </div>
  );
}
