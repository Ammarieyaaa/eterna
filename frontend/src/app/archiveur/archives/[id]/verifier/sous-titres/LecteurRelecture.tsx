"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { LigneSousTitre } from "./PageSousTitresClient";

/**
 * C7 · La séquence elle-même, avec la ligne de sous-titre en cours par-dessus : on relit
 * sur l'image, et une correction s'affiche tout de suite (texte en cours d'édition).
 */
export function LecteurRelecture({
  apercu,
  vignette,
  numero,
  debutSequence,
  lignes,
  textes,
}: {
  apercu?: string | null;
  vignette?: string | null;
  numero: number;
  debutSequence: number;
  lignes: LigneSousTitre[];
  textes: Record<string, string>;
}) {
  const t = useTranslations("lecteur_relecture");
  const [temps, setTemps] = useState<number | null>(null);
  // L'aperçu commence au début de la séquence ; les lignes sont datées dans l'archive.
  const absolu = temps === null ? null : debutSequence + temps;
  const ligne =
    absolu === null
      ? lignes[0]
      : lignes.find((l) => absolu >= l.debut_s && absolu < l.fin_s);
  const texte = ligne ? (textes[ligne.id] ?? ligne.texte) : "";

  return (
    <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-ecran">
      {apercu ? (
        <video
          className="size-full object-contain"
          src={apercu}
          poster={vignette ?? undefined}
          controls
          preload="metadata"
          aria-label={t("sequence", { numero })}
          onTimeUpdate={(e) => setTemps(e.currentTarget.currentTime)}
          onSeeked={(e) => setTemps(e.currentTarget.currentTime)}
        />
      ) : (
        <div className="flex size-full items-center justify-center text-petit text-sur-ecran/70">
          {t("apercu_en_preparation")}
        </div>
      )}
      {texte && (
        <p
          aria-live="off"
          dir="auto"
          className="pointer-events-none absolute inset-x-4 bottom-12 text-center text-corps text-sous-titre [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]"
        >
          {texte}
        </p>
      )}
    </div>
  );
}
