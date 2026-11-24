"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { SymboleEterna } from "@/components/Logo";
import { api } from "@/lib/api";
import { useFormats } from "@/lib/formats";
import type { ResultatRecherche } from "@/lib/recherche";

/** Largeur d'un morceau de bande (image + ligne de cadre) : 320 px, 220 px sur téléphone.
 *  Multiple de 20 px, la période des perforations (voir .bande-pellicule). */
const PAS_GRAND = 320;
const PAS_PETIT = 220;
/** Défilement automatique, en images par seconde. */
const VITESSE = 0.09;
/** Au-delà de cet angle, un morceau est derrière les bords : on ne le dessine pas. */
const ANGLE_MAX = 80;
/** Environ cinq images sont visibles à la fois : en dessous, on intercale des photographies. */
const IMAGES_VISIBLES = 5;

/**
 * Photographies d'archives du domaine public (Wikimedia Commons), décor de la bande entre les
 * séquences. Ce ne sont pas des séquences d'Eterna : ni cliquables, ni vendues.
 * Sources et auteurs : docs/credits-photos-accueil.md.
 */
const PHOTOS = [
  "tunis-souk",
  "kairouan-marche",
  "quebec-parlement",
  "saint-louis-marche",
  "constantine-pont",
  "port-au-prince-tramway",
  "biskra-marche",
  "tunis-rue",
].map((nom) => `/accueil/${nom}.jpg`);

type Vue = { s: ResultatRecherche; copie: boolean } | { photo: string };

/**
 * Bande de pellicule de l'accueil : les dernières séquences publiées, comme les images d'une même
 * bobine, posées bord à bord sur une courbe (petite au milieu, proche aux bords) qui tourne.
 * On peut la faire tourner à la souris ou au doigt ; elle s'arrête au survol.
 * Seules des séquences visibles sont renvoyées par l'API (règle 1). Rien n'est inventé :
 * s'il y en a peu, chacune passe une fois par écran, séparée par des images d'amorce (pellicule
 * vierge) ; s'il n'y en a aucune, rien.
 */
export function BandePellicule({ className }: { className?: string }) {
  const [sequences, setSequences] = useState<ResultatRecherche[] | null>(null);

  useEffect(() => {
    let annule = false;
    api
      .lire<ResultatRecherche[]>("/recherche/recentes?limite=12")
      // La bande est faite d'images : une séquence sans vignette n'y a pas sa place.
      .then((liste) => !annule && setSequences(liste.filter((s) => s.vignette)))
      .catch(() => !annule && setSequences([]));
    return () => {
      annule = true;
    };
  }, []);

  if (sequences === null)
    return (
      <div aria-hidden="true" className={className} style={{ height: 400 }} />
    );
  return <Bande sequences={sequences} className={className} />;
}

function Bande({
  sequences,
  className,
}: {
  sequences: ResultatRecherche[];
  className?: string;
}) {
  const t = useTranslations("accueil");
  const f = useFormats();
  const morceaux = useRef<Array<HTMLElement | null>>([]);
  const position = useRef(0);
  const enPause = useRef(false);
  const glisse = useRef<{
    x: number;
    depart: number;
    bouge: boolean;
    id: number;
  } | null>(null);
  const [ecran, setEcran] = useState(1440);

  useEffect(() => {
    const mesurer = () => setEcran(window.innerWidth);
    mesurer();
    window.addEventListener("resize", mesurer);
    return () => window.removeEventListener("resize", mesurer);
  }, []);

  // Géométrie : les morceaux sont les côtés d'un polygone inscrit dans un cylindre vu de
  // l'intérieur. Chaque morceau touche exactement le suivant, donc la bande reste continue.
  const geo = useMemo(() => {
    const pas = ecran < 640 ? PAS_PETIT : PAS_GRAND;
    const rayon = Math.max(ecran * 0.75, pas * 3.2);
    const recul = Math.min(300, rayon * 0.3); // le milieu est plus loin, donc plus petit
    const delta = (2 * Math.atan((pas - 1) / (2 * rayon)) * 180) / Math.PI; // 1 px de recouvrement
    // Un motif = chaque séquence, suivie de photographies s'il y en a peu (la même ne se voit
    // qu'une fois par écran). Sans séquence publiée, la bande ne montre que les photographies.
    const amorces =
      sequences.length === 0
        ? 0
        : sequences.length < IMAGES_VISIBLES
          ? Math.ceil((IMAGES_VISIBLES - sequences.length) / sequences.length)
          : 0;
    const motif =
      sequences.length === 0 ? PHOTOS.length : sequences.length * (1 + amorces);
    const voulu = Math.ceil((2 * ANGLE_MAX) / delta) + 2;
    // La boucle doit contenir un nombre entier de séries de photographies : sinon, au point
    // où la bande se referme, la même photographie se retrouve deux fois à l'écran.
    const photosParMotif =
      sequences.length === 0 ? PHOTOS.length : sequences.length * amorces;
    let nombre = Math.ceil(voulu / motif) * motif;
    while (
      photosParMotif > 0 &&
      ((nombre / motif) * photosParMotif) % PHOTOS.length !== 0
    )
      nombre += motif;
    return { pas, rayon, recul, delta, nombre, amorces };
  }, [ecran, sequences.length]);

  const vues = useMemo<Vue[]>(() => {
    const motif: Array<ResultatRecherche | null> =
      sequences.length === 0
        ? PHOTOS.map(() => null)
        : sequences.flatMap((s) => [s, ...Array<null>(geo.amorces).fill(null)]);
    let photo = 0;
    return Array.from({ length: geo.nombre }, (_, i) => {
      const s = motif[i % motif.length];
      // Les photographies tournent sur toute la bande : on ne voit pas deux fois la même de suite.
      return s
        ? { s, copie: i >= motif.length }
        : { photo: PHOTOS[photo++ % PHOTOS.length] };
    });
  }, [geo.nombre, geo.amorces, sequences]);

  useEffect(() => {
    const lent =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    const { rayon, recul, delta, nombre } = geo;
    let avant = performance.now();
    let image = 0;
    const tourner = (maintenant: number) => {
      const ecoule = Math.min(maintenant - avant, 100);
      avant = maintenant;
      if (!enPause.current && !glisse.current && !lent)
        position.current += (VITESSE * ecoule) / 1000;
      morceaux.current.forEach((m, i) => {
        if (!m) return;
        const k =
          ((((i - position.current + nombre / 2) % nombre) + nombre) % nombre) -
          nombre / 2;
        const angle = k * delta;
        m.style.visibility = Math.abs(angle) > ANGLE_MAX ? "hidden" : "visible";
        m.style.transform = `translateZ(${rayon - recul}px) rotateY(${-angle}deg) translateZ(${-rayon}px)`;
      });
      image = requestAnimationFrame(tourner);
    };
    image = requestAnimationFrame(tourner);
    return () => cancelAnimationFrame(image);
  }, [geo]);

  const largeurImage = geo.pas - 6;
  const hauteurImage = Math.round((largeurImage * 11) / 16);
  const hauteurBande = hauteurImage + 60;
  const placer = (i: number) => (el: HTMLElement | null) => {
    morceaux.current[i] = el;
  };
  const style = {
    width: geo.pas,
    left: -geo.pas / 2,
    top: -hauteurBande / 2,
    visibility: "hidden" as const,
  };

  return (
    <div
      role="region"
      aria-label={t("bande_aria")}
      className={className}
      style={{
        position: "relative",
        height: hauteurBande + 70,
        overflow: "hidden",
        perspective: 900,
        touchAction: "pan-y",
        // Les bords se fondent dans la salle (masque : la lumière des rideaux reste visible).
        maskImage:
          "linear-gradient(90deg, transparent, #000 9%, #000 91%, transparent)",
      }}
      onMouseEnter={() => (enPause.current = true)}
      onMouseLeave={() => (enPause.current = false)}
      onFocus={() => (enPause.current = true)}
      onBlur={() => (enPause.current = false)}
      onPointerDown={(e) => {
        glisse.current = {
          x: e.clientX,
          depart: position.current,
          bouge: false,
          id: e.pointerId,
        };
      }}
      onPointerMove={(e) => {
        const g = glisse.current;
        if (!g || g.id !== e.pointerId) return;
        const dx = e.clientX - g.x;
        if (!g.bouge && Math.abs(dx) > 6) {
          g.bouge = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (g.bouge) position.current = g.depart - dx / geo.pas;
      }}
      onPointerUp={() => {
        // Le clic qui suit un glissement ne doit pas ouvrir la séquence.
        const g = glisse.current;
        window.setTimeout(() => {
          if (glisse.current === g) glisse.current = null;
        });
      }}
      onPointerCancel={() => (glisse.current = null)}
      onClickCapture={(e) => {
        if (glisse.current?.bouge) e.preventDefault();
        glisse.current = null;
      }}
    >
      {/* rtl-ok : pivot central du carrousel 3D, le même dans les deux sens. */}
      <div
        className="absolute top-1/2 left-1/2"
        style={{ transformStyle: "preserve-3d" }}
      >
        {vues.map((v, i) => {
          if ("photo" in v)
            return (
              <Decor
                key={`photo-${i}`}
                ref={placer(i)}
                style={style}
                hauteurImage={hauteurImage}
                photo={v.photo}
              />
            );
          const { s, copie } = v;
          return (
            <Link
              key={`${s.id}-${i}`}
              ref={placer(i)}
              href={`/sequences/${s.id}`}
              draggable={false}
              tabIndex={copie ? -1 : undefined}
              aria-hidden={copie || undefined}
              aria-label={
                copie
                  ? undefined
                  : f.liste([s.titre ?? t("bande_sequence"), s.lieu, s.annee])
              }
              className="bande-pellicule group absolute block select-none will-change-transform focus-visible:outline-none"
              style={style}
            >
              <span
                className="relative block overflow-hidden bg-[#000] group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 group-focus-visible:outline-sous-titre"
                style={{ height: hauteurImage }}
              >
                {s.vignette ? (
                  // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
                  <img
                    src={s.vignette}
                    alt=""
                    draggable={false}
                    className="size-full object-cover [filter:sepia(.3)_contrast(1.05)]"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center bg-gradient-to-br from-[#2a241f] to-[#0e0c0a]">
                    <SymboleEterna className="w-14 opacity-25 sm:w-24 brightness-0 invert" />
                  </span>
                )}
                <span className="absolute inset-x-0 top-0 flex justify-between bg-gradient-to-b from-[#000]/60 to-transparent px-3.5 pt-3 pb-5 font-narrow text-[12px] text-[#fff] sm:text-[14px]">
                  <span className="truncate">
                    {f.liste([s.lieu, s.annee])}
                  </span>
                  {s.langue && <span>{f.langue(s.langue)}</span>}
                </span>
                {s.phrase && (
                  <span
                    className={`absolute inset-x-[6%] bottom-3 text-center font-parole text-[14px] sm:text-[18px] leading-snug text-sous-titre [text-shadow:0_1px_4px_#000] transition-opacity ${
                      s.vignette
                        ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                        : ""
                    }`}
                  >
                    « {s.phrase} »
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** Photographie d'archives entre deux séquences : décor, ni lien ni séquence (voir PHOTOS). */
function Decor({
  ref,
  style,
  hauteurImage,
  photo,
}: {
  ref: (el: HTMLElement | null) => void;
  style: React.CSSProperties;
  hauteurImage: number;
  photo: string;
}) {
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className="bande-pellicule absolute block will-change-transform"
      style={style}
    >
      <span
        className="relative block overflow-hidden bg-[#1c1814]"
        style={{ height: hauteurImage }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- petite image fixe, déjà optimisée */}
        <img
          src={photo}
          alt=""
          draggable={false}
          className="size-full object-cover [filter:sepia(.25)_contrast(1.05)_brightness(.92)]"
        />
      </span>
    </span>
  );
}
