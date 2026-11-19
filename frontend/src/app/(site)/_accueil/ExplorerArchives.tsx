"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LANGUES_EXPLORER, REGIONS, THEMES } from "@/lib/recherche";

/**
 * « Explorer les archives » (B1) : une rangée de cartes par entrée (région, langue, thème),
 * qu'on fait défiler de côté (flèches, molette, doigt ou clavier). Chaque carte lance la recherche.
 * Les photographies sont des archives du domaine public, en décor (docs/credits-photos-accueil.md).
 */

const PHOTO_REGION: Record<(typeof REGIONS)[number], string> = {
  "Afrique de l'Ouest": "saint-louis-marche",
  Maghreb: "kairouan-marche",
  "Amérique du Nord": "quebec-parlement",
  Caraïbes: "port-au-prince-tramway",
  "Proche-Orient": "beyrouth-vue",
  "Afrique centrale": "congo-baringa",
};

const PHOTO_THEME: Record<(typeof THEMES)[number], string> = {
  "Fêtes et mariages": "noce-bourree",
  Musique: "studio-musique",
  "Marchés et métiers": "biskra-marche",
  "Radio et télévision": "studio-radio",
  "Vie quotidienne": "tunis-rue",
};

/** « Bonjour » dans chaque langue, dans son écriture (lang : pour la lecture et la police). */
const SALUT: Record<string, { mot: string; lang: string; dir?: "rtl"; dit?: string }> = {
  wo: { mot: "Nanga def", lang: "wo" },
  derja: { mot: "عسلامة", lang: "aeb", dir: "rtl", dit: "Aslema" },
  ht: { mot: "Bonjou", lang: "ht" },
  ber: { mot: "ⴰⵣⵓⵍ", lang: "zgh", dit: "Azul" },
  ln: { mot: "Mbote", lang: "ln" },
  apc: { mot: "مرحبا", lang: "apc", dir: "rtl", dit: "Marhaba" },
  fr: { mot: "Bonjour", lang: "fr" },
};

const recherche = (params: Record<string, string>) => `/recherche?${new URLSearchParams(params)}`;

export function ExplorerArchives() {
  return (
    <div className="mt-12 flex flex-col gap-14">
      <Rangee titre="Par région">
        {REGIONS.map((region) => (
          <CartePhoto
            key={region}
            href={recherche({ q: region, region })}
            libelle={region}
            photo={PHOTO_REGION[region]}
          />
        ))}
      </Rangee>

      <Rangee titre="Par langue">
        {LANGUES_EXPLORER.map(({ code, libelle }) => {
          const salut = SALUT[code];
          return (
            <Link
              key={code}
              href={recherche({ q: `archives en ${libelle}`, langue: code })}
              aria-label={`Archives en ${libelle}`}
              className="carte-salle carte-explorer flex w-[220px] shrink-0 snap-start flex-col justify-between rounded-xl bg-surface p-6 hover:bg-sureleve sm:w-[240px]"
            >
              <span aria-hidden="true">
                <span lang={salut?.lang} dir={salut?.dir} className="block font-parole text-[52px] leading-[1.05] text-encre">
                  {salut?.mot ?? libelle}
                </span>
                {salut?.dit && <span className="mt-2 block text-petit text-secondaire">{salut.dit}</span>}
              </span>
              <span aria-hidden="true" className="flex items-center gap-2 text-corps-large font-medium text-encre">
                <span className="h-0.5 w-5 bg-accent" />
                {libelle}
              </span>
            </Link>
          );
        })}
      </Rangee>

      <Rangee titre="Par thème">
        {THEMES.map((theme) => (
          <CartePhoto key={theme} href={recherche({ q: theme })} libelle={theme} photo={PHOTO_THEME[theme]} />
        ))}
      </Rangee>
    </div>
  );
}

function CartePhoto({ href, libelle, photo }: { href: string; libelle: string; photo: string }) {
  return (
    <Link
      href={href}
      className="carte-salle carte-explorer group relative block w-[260px] shrink-0 snap-start overflow-hidden rounded-xl bg-surface sm:w-[300px]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- petite image fixe, déjà optimisée */}
      <img
        src={`/accueil/${photo}.jpg`}
        alt=""
        className="size-full object-cover transition-transform duration-500 [filter:sepia(.2)_contrast(1.05)] group-hover:scale-[1.03]"
      />
      <span className="absolute inset-0 bg-gradient-to-t from-[#000]/80 via-[#000]/10 to-transparent" />
      <span className="absolute inset-x-5 bottom-5 flex items-center gap-2 text-[22px] leading-tight font-semibold text-[#fff]">
        <span aria-hidden="true" className="h-0.5 w-5 shrink-0 bg-accent" />
        {libelle}
      </span>
    </Link>
  );
}

/** Une rangée qui défile de côté, avec ses deux flèches (désactivées aux bouts). */
function Rangee({ titre, children }: { titre: string; children: ReactNode }) {
  const piste = useRef<HTMLDivElement>(null);
  const [bouts, setBouts] = useState({ debut: true, fin: false });

  const mesurer = useCallback(() => {
    const p = piste.current;
    if (!p) return;
    setBouts({ debut: p.scrollLeft < 8, fin: p.scrollLeft + p.clientWidth > p.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    mesurer();
    window.addEventListener("resize", mesurer);
    return () => window.removeEventListener("resize", mesurer);
  }, [mesurer]);

  const defiler = (sens: 1 | -1) => {
    const p = piste.current;
    if (!p) return;
    const lent = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    p.scrollBy({ left: sens * p.clientWidth * 0.8, behavior: lent ? "auto" : "smooth" });
  };

  return (
    <div role="group" aria-label={titre}>
      <div className="flex items-end justify-between gap-4">
        <h3 className="text-h3 font-semibold">{titre}</h3>
        <div className="flex gap-2">
          <BoutonFleche sens={-1} titre={titre} desactive={bouts.debut} onClick={() => defiler(-1)} />
          <BoutonFleche sens={1} titre={titre} desactive={bouts.fin} onClick={() => defiler(1)} />
        </div>
      </div>
      <div
        ref={piste}
        onScroll={mesurer}
        className="rangee-explorer mt-5 flex h-[260px] snap-x snap-mandatory gap-4 overflow-x-auto pb-1 sm:h-[300px]"
      >
        {children}
      </div>
    </div>
  );
}

function BoutonFleche({
  sens,
  titre,
  desactive,
  onClick,
}: {
  sens: 1 | -1;
  titre: string;
  desactive: boolean;
  onClick: () => void;
}) {
  const Icone = sens === 1 ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={desactive}
      aria-label={`${titre} : ${sens === 1 ? "suivants" : "précédents"}`}
      className="bouton-salle inline-flex size-11 items-center justify-center rounded-full border border-bordure-forte text-encre hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <Icone aria-hidden="true" className="size-5" strokeWidth={1.75} />
    </button>
  );
}
