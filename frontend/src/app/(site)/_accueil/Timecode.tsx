"use client";

import { useEffect, useRef } from "react";

/** Timecode qui tourne (25 images par seconde), comme sur l'écran d'une caméra. Décoratif. */
export function Timecode({ className }: { className?: string }) {
  const texte = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const debut = performance.now();
    const deux = (n: number) => String(n).padStart(2, "0");
    let image = 0;
    const tic = () => {
      const f = Math.floor((performance.now() - debut) / 40);
      if (texte.current) {
        texte.current.textContent = `${deux(Math.floor(f / 90000))}:${deux(Math.floor(f / 1500) % 60)}:${deux(Math.floor(f / 25) % 60)}:${deux(f % 25)}`;
      }
      image = requestAnimationFrame(tic);
    };
    image = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(image);
  }, []);

  return (
    <span aria-hidden="true" className={className}>
      <span className="point-rec" />
      <span ref={texte} className="font-narrow tabular-nums tracking-wide">
        00:00:00:00
      </span>
    </span>
  );
}
