"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { cx } from "@/lib/classes";

type Props = {
  libelle: string;
  /** Noms affichés, dans l'ordre de la liste (« derja », « français »…). */
  options: readonly string[];
  /** Langues choisies, séparées par des virgules (format attendu par `codesLangues`). */
  valeur: string;
  changer: (valeur: string) => void;
  /** Ajoute « Autre » : un champ libre pour une langue absente de la liste. */
  autre?: boolean;
  aide?: string;
  /** Nom affiché d'une option, dans la langue de l'interface (la valeur, elle, ne change pas). */
  libelleOption?: (option: string) => string;
  className?: string;
};

function separer(valeur: string): string[] {
  return valeur
    .split(/[,;]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Liste déroulante à choix multiples pour les langues (dépôt C3). */
export function ChoixLangues({ libelle, options, valeur, changer, autre = false, aide, libelleOption, className }: Props) {
  const t = useTranslations("choix_langues");
  const id = useId();
  const racine = useRef<HTMLDivElement>(null);
  const [ouvert, setOuvert] = useState(false);
  const choisies = separer(valeur);
  const connues = new Set(options.map((o) => o.toLocaleLowerCase("fr")));
  const dansLaListe = choisies.filter((c) => connues.has(c.toLocaleLowerCase("fr")));
  const autres = choisies.filter((c) => !connues.has(c.toLocaleLowerCase("fr")));
  const [autreOuvert, setAutreOuvert] = useState(autres.length > 0);
  const [texteAutre, setTexteAutre] = useState(autres.join(", "));

  useEffect(() => {
    if (!ouvert) return;
    function fermer(e: MouseEvent) {
      if (!racine.current?.contains(e.target as Node)) setOuvert(false);
    }
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, [ouvert]);

  function publier(liste: string[], libres: string) {
    changer([...liste, ...(autreOuvert || libres ? separer(libres) : [])].join(", "));
  }

  function basculer(option: string) {
    const deja = dansLaListe.some((c) => c.toLocaleLowerCase("fr") === option.toLocaleLowerCase("fr"));
    const liste = deja
      ? dansLaListe.filter((c) => c.toLocaleLowerCase("fr") !== option.toLocaleLowerCase("fr"))
      : options.filter((o) => o === option || dansLaListe.some((c) => c.toLocaleLowerCase("fr") === o.toLocaleLowerCase("fr")));
    publier(liste, autreOuvert ? texteAutre : "");
  }

  const afficher = (option: string) => {
    const texte = libelleOption ? libelleOption(option) : option;
    return texte.charAt(0).toLocaleUpperCase() + texte.slice(1);
  };
  const resume = choisies.length > 0 ? [...dansLaListe.map(afficher), ...autres].join(", ") : t("choisir");

  return (
    <div
      ref={racine}
      className={cx("relative flex flex-col gap-1.5", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && ouvert) {
          e.stopPropagation();
          setOuvert(false);
        }
      }}
    >
      <span id={`${id}-libelle`} className="text-petit font-medium text-encre">
        {libelle}
      </span>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={ouvert}
        aria-controls={`${id}-liste`}
        aria-labelledby={`${id}-libelle ${id}-resume`}
        onClick={() => setOuvert((o) => !o)}
        className="flex h-12 w-full items-center justify-between gap-2 rounded-lg border border-bordure-forte bg-fond px-4 text-start text-corps text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre"
      >
        <span id={`${id}-resume`} className={cx("truncate", choisies.length === 0 && "text-secondaire")}>
          {resume}
        </span>
        <ChevronDown aria-hidden="true" className={cx("size-4 shrink-0 transition-transform", ouvert && "rotate-180")} />
      </button>
      {aide && <span className="text-petit text-secondaire">{aide}</span>}
      {ouvert && (
        <fieldset
          id={`${id}-liste`}
          className="absolute top-[76px] end-0 start-0 z-30 max-h-72 overflow-y-auto rounded-lg border border-bordure-forte bg-fond p-2 shadow-lg"
        >
          <legend className="sr-only">{libelle}</legend>
          {options.map((option) => {
            const coche = dansLaListe.some((c) => c.toLocaleLowerCase("fr") === option.toLocaleLowerCase("fr"));
            return (
              <label key={option} className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-corps text-encre hover:bg-surface">
                <input type="checkbox" checked={coche} onChange={() => basculer(option)} className="size-4 accent-encre" />
                {afficher(option)}
              </label>
            );
          })}
          {autre && (
            <label className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-corps text-encre hover:bg-surface">
              <input
                type="checkbox"
                checked={autreOuvert}
                onChange={(e) => {
                  setAutreOuvert(e.target.checked);
                  if (!e.target.checked) {
                    setTexteAutre("");
                    changer(dansLaListe.join(", "));
                  }
                }}
                className="size-4 accent-encre"
              />
              {t("autre")}
            </label>
          )}
        </fieldset>
      )}
      {autre && autreOuvert && (
        <input
          aria-label={t("autre_aria", { libelle })}
          placeholder={t("autre_exemple")}
          value={texteAutre}
          maxLength={100}
          onChange={(e) => {
            setTexteAutre(e.target.value);
            changer([...dansLaListe, ...separer(e.target.value)].join(", "));
          }}
          className="h-12 rounded-lg border border-bordure-forte bg-fond px-4 text-corps text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre"
        />
      )}
    </div>
  );
}
