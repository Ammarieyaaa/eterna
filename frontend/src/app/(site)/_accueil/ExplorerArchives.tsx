"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useFormats } from "@/lib/formats";
import { LANGUES_EXPLORER, REGIONS, THEMES, type CleRegion, type CleTheme } from "@/lib/recherche";

/**
 * « Explorer les archives » (B1) : une rangée de cartes par entrée (région, langue, thème),
 * qu'on fait défiler de côté sans jamais en voir le bout (flèches, molette, doigt ou clavier).
 * Chaque carte lance la recherche.
 * Les photographies sont des archives du domaine public, en décor (docs/credits-photos-accueil.md).
 */

const PHOTO_REGION: Record<CleRegion, string> = {
  afrique_ouest: "saint-louis-marche",
  maghreb: "kairouan-marche",
  amerique_nord: "quebec-parlement",
  caraibes: "port-au-prince-tramway",
  proche_orient: "beyrouth-vue",
  afrique_centrale: "congo-baringa",
};

const PHOTO_THEME: Record<CleTheme, string> = {
  fetes: "noce-bourree",
  musique: "studio-musique",
  marches: "biskra-marche",
  radio_television: "studio-radio",
  vie_quotidienne: "tunis-rue",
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
  const t = useTranslations("accueil");
  const tListes = useTranslations("listes");
  const f = useFormats();
  return (
    <div className="mt-12 flex flex-col gap-14">
      <Rangee titre={t("par_region")}>
        {REGIONS.map(({ valeur, cle }) => (
          <CartePhoto
            key={cle}
            href={recherche({ q: tListes(`regions.${cle}`), region: valeur })}
            libelle={tListes(`regions.${cle}`)}
            photo={PHOTO_REGION[cle]}
          />
        ))}
      </Rangee>

      <Rangee titre={t("par_langue")}>
        {LANGUES_EXPLORER.map((code) => {
          const salut = SALUT[code];
          const libelle = f.langue(code) ?? code;
          return (
            <Link
              key={code}
              href={recherche({ q: t("archives_en", { langue: libelle }), langue: code })}
              aria-label={t("archives_en_aria", { langue: libelle })}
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

      <Rangee titre={t("par_theme")}>
        {THEMES.map((theme) => (
          <CartePhoto
            key={theme}
            href={recherche({ q: tListes(`themes.${theme}`) })}
            libelle={tListes(`themes.${theme}`)}
            photo={PHOTO_THEME[theme]}
          />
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

/**
 * Une rangée sans fin : les cartes sont posées cinq fois (deux copies, l'original, deux
 * copies) et l'on démarre sur l'original. Quand le défilement s'arrête loin de l'original, la
 * rangée revient d'un saut invisible (même image, une longueur de rangée plus loin) : on peut
 * tourner indéfiniment dans les deux sens. Cinq jeux plutôt que trois : il reste toujours au
 * moins une longueur et demie de chaque côté, plus qu'un clic ou un geste n'en parcourt. Les copies sont `inert` et cachées aux lecteurs
 * d'écran : chaque carte n'est lue et atteinte au clavier qu'une fois. Rien ne bouge tout seul.
 */
function Rangee({ titre, children }: { titre: string; children: ReactNode }) {
  const piste = useRef<HTMLDivElement>(null);
  const original = useRef<HTMLDivElement>(null);
  const copieSuivante = useRef<HTMLDivElement>(null);

  /** Position de défilement qui amène la 1re carte d'un jeu au bord gauche de la rangée. */
  const position = useCallback((jeu: HTMLDivElement | null) => {
    const p = piste.current;
    const carte = jeu?.firstElementChild;
    if (!p || !carte) return null;
    return p.scrollLeft + carte.getBoundingClientRect().left - p.getBoundingClientRect().left;
  }, []);

  /**
   * Ramène la rangée sur l'original si elle est dans une copie (saut sans animation).
   * En arabe (de droite à gauche), la copie suivante est à gauche et `scrollLeft` décroît :
   * on mesure donc l'écart dans le sens de la rangée, quel qu'il soit.
   */
  const recentrer = useCallback(() => {
    const p = piste.current;
    const debut = position(original.current);
    const fin = position(copieSuivante.current);
    if (!p || debut === null || fin === null || fin === debut) return;
    const sens = Math.sign(fin - debut);
    const l = Math.abs(fin - debut); // longueur d'un jeu de cartes
    const ecart = (p.scrollLeft - debut) * sens;
    if (ecart < -l / 2) p.scrollLeft += sens * l;
    else if (ecart >= l / 2) p.scrollLeft -= sens * l;
  }, [position]);

  useEffect(() => {
    const p = piste.current;
    if (!p) return;
    // Départ sur l'original : même image que la copie de début, donc aucun saut visible.
    const placer = () => {
      const debut = position(original.current);
      if (debut !== null) p.scrollLeft = debut;
    };
    placer();
    window.addEventListener("resize", placer);
    // « scrollend » quand le navigateur le connaît ; sinon, un court délai après le dernier défilement.
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const auDefilement = () => {
      clearTimeout(minuterie);
      minuterie = setTimeout(recentrer, 150);
    };
    const finDefilement = () => {
      clearTimeout(minuterie);
      recentrer();
    };
    const connaitScrollend = "onscrollend" in window;
    if (connaitScrollend) p.addEventListener("scrollend", finDefilement);
    else p.addEventListener("scroll", auDefilement, { passive: true });
    return () => {
      clearTimeout(minuterie);
      window.removeEventListener("resize", placer);
      p.removeEventListener("scrollend", finDefilement);
      p.removeEventListener("scroll", auDefilement);
    };
  }, [position, recentrer]);

  const defiler = (sens: 1 | -1) => {
    const p = piste.current;
    if (!p) return;
    const lent = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    // « Suivants » va vers la fin de la rangée : à droite, ou à gauche en arabe.
    const rtl = getComputedStyle(p).direction === "rtl";
    p.scrollBy({ left: (rtl ? -sens : sens) * p.clientWidth * 0.8, behavior: lent ? "auto" : "smooth" });
  };

  return (
    <div role="group" aria-label={titre}>
      <div className="flex items-end justify-between gap-4">
        <h3 className="text-h3 font-semibold">{titre}</h3>
        <div className="flex gap-2">
          <BoutonFleche sens={-1} titre={titre} onClick={() => defiler(-1)} />
          <BoutonFleche sens={1} titre={titre} onClick={() => defiler(1)} />
        </div>
      </div>
      <div
        ref={piste}
        className="rangee-explorer mt-5 flex h-[260px] snap-x snap-mandatory gap-4 overflow-x-auto pb-1 sm:h-[300px]"
      >
        {[-2, -1, 0, 1, 2].map((rang) =>
          rang === 0 ? (
            <div key={rang} ref={original} className="contents">
              {children}
            </div>
          ) : (
            <div key={rang} ref={rang === 1 ? copieSuivante : undefined} className="contents" inert aria-hidden="true">
              {children}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

function BoutonFleche({ sens, titre, onClick }: { sens: 1 | -1; titre: string; onClick: () => void }) {
  const t = useTranslations("accueil");
  const Icone = sens === 1 ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={sens === 1 ? t("suivants", { titre }) : t("precedents", { titre })}
      className="bouton-salle inline-flex size-11 items-center justify-center rounded-full border border-bordure-forte text-encre hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre"
    >
      <Icone aria-hidden="true" className="size-5 rtl:-scale-x-100" strokeWidth={1.75} />
    </button>
  );
}
