"use client";

/**
 * Petits graphiques des tableaux de bord (archiveur, équipe, créateur), dessinés en HTML :
 * aucune bibliothèque, les couleurs de la palette « Velours » seulement.
 *
 * Règles suivies (guide de visualisation) :
 * - une seule série par graphique, dans l'accent ; pas de légende quand le titre la nomme ;
 * - barres fines (12 px au plus), coin arrondi côté valeur, carrées sur la ligne de base ;
 * - texte en encre (jamais dans la couleur de la donnée) ; valeurs choisies, pas sur chaque barre ;
 * - survol : la valeur du jour ; et toujours un tableau pour les lecteurs d'écran.
 */

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";

export type Jour = { date: string; valeur: number };

const JOUR_COURT: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", timeZone: "UTC" };
const JOUR_LONG: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" };

/** « 2026-11-20 » → date UTC à midi (pas de décalage d'un jour selon le fuseau). */
function enDate(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`);
}

/** Les `n` derniers jours (UTC), du plus ancien à aujourd'hui, au format « AAAA-MM-JJ ». */
export function derniersJours(n: number, maintenant = new Date()): string[] {
  const fin = Date.UTC(
    maintenant.getUTCFullYear(),
    maintenant.getUTCMonth(),
    maintenant.getUTCDate(),
  );
  return Array.from({ length: n }, (_, i) =>
    new Date(fin - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

/** Additionne des valeurs datées dans les `n` derniers jours ; un jour vide vaut zéro. */
export function cumulParJour<T>(
  elements: T[],
  date: (e: T) => string,
  valeur: (e: T) => number,
  n = 30,
): Jour[] {
  const jours = new Map(derniersJours(n).map((d) => [d, 0]));
  for (const e of elements) {
    const d = date(e).slice(0, 10);
    if (jours.has(d)) jours.set(d, jours.get(d)! + valeur(e));
  }
  return [...jours].map(([d, v]) => ({ date: d, valeur: v }));
}

/** Arrondit vers le haut à un repère lisible : 1, 2, 5, 10, 20, 50… */
function repere(max: number): number {
  if (max <= 0) return 1;
  const puissance = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 5, 10].find((m) => m * puissance >= max) ?? 10) * puissance;
}

/**
 * Colonnes par jour (30 jours le plus souvent). Le survol donne la valeur du jour ;
 * le total est écrit sous le titre, le tableau caché reprend chaque jour.
 */
export function HistogrammeJours({
  jours,
  formater = String,
  libelle,
  className,
}: {
  jours: Jour[];
  formater?: (v: number) => string;
  /** Ce que mesure le graphique (« Licences vendues par jour »), pour le tableau caché. */
  libelle: string;
  className?: string;
}) {
  const t = useTranslations("graphiques");
  const f = useFormats();
  const [survol, setSurvol] = useState<number | null>(null);
  const max = repere(Math.max(0, ...jours.map((j) => j.valeur)));
  const actif = survol !== null ? jours[survol] : null;
  return (
    <div className={cx("relative", className)}>
      <div className="flex gap-3">
        {/* Repères de l'axe : le haut et zéro, en texte discret. */}
        <div
          aria-hidden="true"
          className="flex h-32 flex-col justify-between text-end font-narrow text-legende text-secondaire"
        >
          <span>{formater(max)}</span>
          <span>0</span>
        </div>
        <div className="relative min-w-0 flex-1">
          {actif && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 z-10 -translate-x-1/2 -translate-y-full rounded-md bg-encre px-2.5 py-1.5 text-legende whitespace-nowrap text-inverse shadow-menu"
              // Début de ligne (gauche, ou droite en arabe) : les barres suivent le sens de lecture.
              style={{
                insetInlineStart: `${(Math.min(Math.max(survol!, 3), jours.length - 4) + 0.5) * (100 / jours.length)}%`,
              }}
            >
              {t.rich("infobulle", {
                jour: f.date(enDate(actif.date), JOUR_COURT),
                valeur: formater(actif.valeur),
                fort: (morceau) => <span className="font-medium">{morceau}</span>,
              })}
            </div>
          )}
          <div
            aria-hidden="true"
            className="relative flex h-32 items-end border-b border-bordure-forte/60"
            onMouseLeave={() => setSurvol(null)}
          >
            {/* Ligne de repère du haut, très discrète. */}
            <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-bordure/70" />
            {jours.map((j, i) => (
              <span
                key={j.date}
                onMouseEnter={() => setSurvol(i)}
                className="group flex h-full flex-1 items-end justify-center"
              >
                <span
                  className={cx(
                    "w-full max-w-3 rounded-t-[4px] transition-[height,opacity] duration-500",
                    j.valeur > 0 ? "bg-accent" : "bg-transparent",
                    survol !== null && survol !== i && "opacity-45",
                  )}
                  style={{
                    height:
                      j.valeur > 0
                        ? `${Math.max(4, (j.valeur / max) * 100)}%`
                        : 0,
                  }}
                />
              </span>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="mt-1.5 flex justify-between font-narrow text-legende text-secondaire"
          >
            <span>{f.date(enDate(jours[0]?.date ?? ""), JOUR_COURT)}</span>
            <span>{f.date(enDate(jours.at(-1)?.date ?? ""), JOUR_COURT)}</span>
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>{libelle}</caption>
        <thead>
          <tr>
            <th scope="col">{t("jour")}</th>
            <th scope="col">{t("valeur")}</th>
          </tr>
        </thead>
        <tbody>
          {jours.map((j) => (
            <tr key={j.date}>
              <td>{f.date(enDate(j.date), JOUR_LONG)}</td>
              <td>{formater(j.valeur)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Un tout partagé en deux (règle 11 : 80 % pour l'archiveur, 20 % pour Eterna) : barre fine,
 * séparée par un vide de 2 px, et sa légende écrite (jamais la couleur seule).
 */
export function BarrePartage({
  parts,
  libelle,
}: {
  parts: Array<{
    libelle: string;
    valeur: number;
    texte: string;
    principale?: boolean;
  }>;
  libelle: string;
}) {
  const total = parts.reduce((s, p) => s + p.valeur, 0) || 1;
  return (
    <div>
      <div
        role="img"
        aria-label={libelle}
        className="flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        {parts.map((p) => (
          <span
            key={p.libelle}
            className={cx(
              "h-full rounded-full",
              p.principale ? "bg-accent" : "bg-bordure-forte/45",
            )}
            style={{ width: `${(p.valeur / total) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap justify-between gap-x-4 gap-y-1 text-petit text-secondaire">
        {parts.map((p) => (
          <li key={p.libelle} className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={cx(
                "size-2.5 rounded-sm",
                p.principale ? "bg-accent" : "bg-bordure-forte/45",
              )}
            />
            <span>
              <span className={cx(p.principale && "font-medium text-encre")}>
                {p.libelle}
              </span>{" "}
              · {p.texte}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barres horizontales d'une même grandeur (usages, langues, statuts), valeur au bout. */
export function BarresListe({
  lignes,
  formater = String,
  libelle,
}: {
  lignes: Array<{ libelle: string; valeur: number }>;
  formater?: (v: number) => string;
  libelle: string;
}) {
  const id = useId();
  const max = Math.max(1, ...lignes.map((l) => l.valeur));
  return (
    <ul aria-labelledby={id} className="flex flex-col gap-3">
      <li id={id} className="sr-only">
        {libelle}
      </li>
      {lignes.map((l) => (
        <li key={l.libelle}>
          <div className="flex items-baseline justify-between gap-3 text-petit">
            <span className="text-encre">{l.libelle}</span>
            <span className="font-medium text-encre">{formater(l.valeur)}</span>
          </div>
          <div
            aria-hidden="true"
            className="mt-1.5 h-2 rounded-full bg-sureleve"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-700"
              style={{
                width:
                  l.valeur > 0 ? `${Math.max(3, (l.valeur / max) * 100)}%` : 0,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Anneau d'avancement (« 4 étapes sur 6 ») : vert quand tout est fait. */
export function Anneau({
  fait,
  total,
  libelle,
}: {
  fait: number;
  total: number;
  libelle: string;
}) {
  const part = total > 0 ? fait / total : 0;
  const r = 17;
  const tour = 2 * Math.PI * r;
  return (
    <span
      role="img"
      aria-label={libelle}
      className="relative inline-grid size-11 shrink-0 place-items-center"
    >
      <svg
        viewBox="0 0 44 44"
        className="absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          strokeWidth="4"
          className="stroke-sureleve"
        />
        {part > 0 && (
          <circle
            cx="22"
            cy="22"
            r={r}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${part * tour} ${tour}`}
            className={cx(
              "transition-[stroke-dasharray] duration-700",
              part >= 1 ? "stroke-succes" : "stroke-accent",
            )}
          />
        )}
      </svg>
      <span
        aria-hidden="true"
        className="font-narrow text-legende font-medium text-encre"
      >
        {fait}/{total}
      </span>
    </span>
  );
}
