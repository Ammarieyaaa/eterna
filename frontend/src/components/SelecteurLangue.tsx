"use client";

import { useEffect, useRef, useState } from "react";
import { Globe } from "lucide-react";
import { useLocale } from "@/lib/useLocale";
import { LOCALES, type Locale } from "@/lib/i18n";
import { cx } from "@/lib/classes";

/** Noms affichés pour chaque locale — toujours dans leur propre langue / écriture. */
const NOMS: Record<Locale, string> = {
  fr: "Français",
  ar: "العربية",
  en: "English",
  derja: "تونسي (دِرجة)",
  ht: "Kreyòl ayisyen",
  wo: "Wolof",
};

/** Direction du texte pour chaque langue. */
const DIR: Record<Locale, "ltr" | "rtl"> = {
  fr: "ltr",
  ar: "rtl",
  en: "ltr",
  derja: "rtl",
  ht: "ltr",
  wo: "ltr",
};

/**
 * Sélecteur de langue de l'interface (PX-02).
 * Supporte le français, l'arabe, l'anglais, la derja tunisienne, le créole haïtien et le wolof.
 * Stocke le choix dans le cookie « eterna-langue » via une Server Action.
 */
export function SelecteurLangue({ className }: { className?: string }) {
  const { locale, changer, pending } = useLocale();
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);

  /* Ferme la liste quand on clique en dehors. */
  useEffect(() => {
    if (!ouvert) return;
    function fermer(e: MouseEvent) {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    }
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, [ouvert]);

  return (
    <div ref={racine} className={cx("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        aria-label={`Langue de l'interface : ${NOMS[locale]}`}
        onClick={() => setOuvert((o) => !o)}
        disabled={pending}
        className={cx(
          "inline-flex h-9 items-center gap-1.5 rounded-full border border-bordure px-3 text-petit font-medium text-encre transition-opacity hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre",
          pending && "opacity-50",
        )}
      >
        <Globe aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        <span>{NOMS[locale]}</span>
      </button>

      {ouvert && (
        <ul
          role="listbox"
          aria-label="Choisir la langue"
          className="absolute right-0 top-11 z-50 w-48 rounded-xl border border-bordure-forte bg-fond py-1 shadow-lg"
        >
          {LOCALES.map((l) => (
            <li key={l} role="option" aria-selected={l === locale}>
              <button
                type="button"
                dir={DIR[l]}
                onClick={() => {
                  changer(l);
                  setOuvert(false);
                }}
                className={cx(
                  "w-full px-4 py-2.5 text-left text-corps hover:bg-surface",
                  l === locale ? "font-semibold text-encre" : "text-secondaire",
                )}
              >
                {NOMS[l]}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
