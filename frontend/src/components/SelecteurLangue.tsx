"use client";

import { Check, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { cx } from "@/lib/classes";
import { estRTL, LOCALES, NOMS_LANGUES } from "@/lib/i18n";
import { useLocale } from "@/lib/useLocale";

/**
 * Sélecteur de langue de l'interface (PX-02b) : français, arabe, anglais.
 *
 * Un bouton qui ouvre une courte liste (motif « disclosure ») : Échap ou un clic à
 * l'extérieur la ferment et rendent le focus au bouton. Chaque langue est écrite dans sa
 * propre langue, avec son attribut `lang` et son sens de lecture, pour que les lecteurs
 * d'écran la prononcent juste. Le choix est gardé un an dans le cookie « eterna-langue ».
 */
export function SelecteurLangue({ className }: { className?: string }) {
  const t = useTranslations("selecteur_langue");
  const { locale, changer, pending } = useLocale();
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const idListe = useId();

  useEffect(() => {
    if (!ouvert) return;
    function clic(e: MouseEvent) {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    }
    function touche(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setOuvert(false);
      bouton.current?.focus();
    }
    document.addEventListener("mousedown", clic);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("mousedown", clic);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]);

  return (
    <div ref={racine} className={cx("relative", className)}>
      <button
        ref={bouton}
        type="button"
        aria-expanded={ouvert}
        aria-controls={idListe}
        aria-label={t("libelle", { langue: NOMS_LANGUES[locale] })}
        onClick={() => setOuvert((o) => !o)}
        disabled={pending}
        className={cx(
          "inline-flex h-9 items-center gap-1.5 rounded-full border border-bordure px-3 text-petit font-medium text-encre transition-opacity hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre",
          pending && "opacity-50",
        )}
      >
        <Globe aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
        <span lang={locale}>{NOMS_LANGUES[locale]}</span>
      </button>

      {ouvert && (
        <ul
          id={idListe}
          aria-label={t("choisir")}
          className="absolute end-0 top-11 z-50 w-48 rounded-xl border border-bordure-forte bg-fond py-1 shadow-lg"
        >
          {LOCALES.map((l) => (
            <li key={l}>
              <button
                type="button"
                lang={l}
                dir={estRTL(l) ? "rtl" : "ltr"}
                aria-current={l === locale ? "true" : undefined}
                onClick={() => {
                  setOuvert(false);
                  bouton.current?.focus();
                  if (l !== locale) changer(l);
                }}
                className={cx(
                  "flex w-full items-center justify-between gap-3 px-4 py-2.5 text-start text-corps hover:bg-surface focus-visible:bg-surface focus-visible:outline-none",
                  l === locale ? "font-semibold text-encre" : "text-secondaire",
                )}
              >
                {NOMS_LANGUES[l]}
                {l === locale && <Check aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
