import { Search } from "lucide-react";
import Link from "next/link";
import { cx } from "@/lib/classes";

/**
 * « Décrivez une scène » (B1) : des photographies d'archives du domaine public, chacune avec la
 * phrase qu'un créateur pourrait taper. Un clic lance la recherche avec cette phrase : on voit ce
 * que fait Eterna, et l'on arrive sur la recherche. Ce sont des images de décor, pas des séquences
 * vendues (crédits : docs/credits-photos-accueil.md).
 */
const EXEMPLES = [
  {
    photo: "hanoi-marche-riz",
    phrase: "des paniers de riz sur un marché de Hanoï",
    grande: true,
  },
  { photo: "alger-port", phrase: "des passagers qui débarquent à Alger" },
  { photo: "tunis-bab-souika", phrase: "la place Bab Souika à Tunis" },
  { photo: "montreal-prince-arthur", phrase: "une rue de Montréal vers 1910" },
  {
    photo: "annaba-marchands",
    phrase: "des marchands de pain sur une place d'Annaba",
  },
  {
    photo: "tunisie-caravane",
    phrase: "une caravane de chameaux le long d'une avenue",
    large: true,
  },
] as const;

export function DecrivezUneScene() {
  return (
    <section aria-labelledby="titre-decrivez">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <h2
          id="titre-decrivez"
          className="max-w-[760px] text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[48px]"
        >
          Décrivez une scène. La recherche la retrouve.
        </h2>
        <p className="max-w-[440px] text-corps-large text-secondaire">
          Un lieu, un geste, une époque : quelques mots suffisent, dans votre
          langue. Essayez avec l&apos;une de ces images.
        </p>
      </div>

      <ul className="mt-12 grid auto-rows-[240px] gap-4 sm:grid-cols-2 sm:auto-rows-[260px] lg:grid-cols-4">
        {EXEMPLES.map((e) => (
          <li
            key={e.photo}
            className={cx(
              "min-w-0",
              "grande" in e && e.grande && "sm:col-span-2 sm:row-span-2",
              "large" in e && e.large && "sm:col-span-2 lg:col-span-4",
            )}
          >
            <Link
              href={`/recherche?${new URLSearchParams({ q: e.phrase })}`}
              aria-label={`Chercher « ${e.phrase} »`}
              className="carte-explorer group relative block size-full overflow-hidden rounded-xl bg-ecran"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- petite image fixe, déjà optimisée */}
              <img
                src={`/accueil/${e.photo}.jpg`}
                alt=""
                loading="lazy"
                className="size-full scale-[1.06] object-cover transition-transform duration-500 [filter:sepia(.15)_contrast(1.05)] group-hover:scale-[1.09] motion-reduce:transition-none"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#000]/55 via-transparent to-transparent"
              />
              {/* La barre de recherche telle qu'on la tape, posée sur l'image. */}
              <span
                aria-hidden="true"
                className="absolute inset-x-3 bottom-3 flex items-center gap-2.5 rounded-[24px] bg-[#fafafa] py-1.5 pr-1.5 pl-4 text-[#1f1415] shadow-[0_8px_24px_-8px_rgb(0_0_0/0.5)] transition-transform duration-300 group-hover:-translate-y-0.5 sm:inset-x-4 sm:bottom-4"
              >
                <Search
                  className="size-4 shrink-0 text-[#4f4546]"
                  strokeWidth={1.75}
                />
                <span className="line-clamp-2 min-w-0 flex-1 text-petit leading-[18px]">
                  {e.phrase}
                </span>
                <span className="shrink-0 rounded-full bg-[#7d0c14] px-3 py-1.5 text-[13px] font-medium text-[#fff]">
                  Chercher
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
