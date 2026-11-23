"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/classes";

export type EntreeNavigation = {
  libelle: string;
  href: string;
  /** Icône déjà rendue (un composant ne peut pas passer du serveur au client). */
  icone: React.ReactNode;
  /** Nombre d'éléments en attente (masqué si absent ou nul). */
  compteur?: number;
};

type Props = EntreeNavigation & {
  /** « parentheses » : « À vérifier (1) » (C1) ; « pastille » : rond encre (D1). */
  styleCompteur: "parentheses" | "pastille";
  /** Style de l'entrée active : fond surélevé (C1) ou carte blanche bordée (D1). */
  styleActif: "sureleve" | "carte";
  /** Racine de l'espace : ne devient active que sur sa propre page. */
  exact?: boolean;
  /** Imposé par le parent (rubriques en `?onglet=` de Mon espace) ; sinon, d'après le chemin. */
  actif?: boolean;
};

export function ElementNavigation({ libelle, href, icone, compteur, styleCompteur, styleActif, exact, actif: impose }: Props) {
  const t = useTranslations("commun");
  const chemin = usePathname();
  const actif = impose ?? (exact ? chemin === href : chemin === href || chemin.startsWith(`${href}/`));
  const aCompteur = compteur !== undefined && compteur > 0;
  return (
    <li className="shrink-0 lg:shrink">
      <Link
        href={href}
        aria-current={actif ? "page" : undefined}
        className={cx(
          "relative flex items-center gap-2.5 rounded-lg border py-2.5 pe-2 ps-3 text-corps transition-colors",
          // Rubrique active : un trait sang-de-bœuf (accent).
          actif && "before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-accent",
          actif
            ? styleActif === "sureleve"
              ? "border-transparent bg-sureleve font-medium text-encre"
              : "border-bordure bg-fond text-encre"
            : cx(
                "border-transparent hover:bg-sureleve/60",
                // C1 : entrées inactives en gris ; D1 : en encre.
                styleActif === "sureleve" ? "text-secondaire hover:text-encre" : "text-encre",
              ),
        )}
      >
        {icone}
        <span className="flex-1 whitespace-nowrap">
          {libelle}
          {aCompteur && styleCompteur === "parentheses" && ` (${compteur})`}
        </span>
        {aCompteur && styleCompteur === "pastille" && (
          <span className="rounded-full bg-encre px-2 py-0.5 text-petit font-medium text-inverse">
            {compteur}
            <span className="sr-only"> {t("en_attente")}</span>
          </span>
        )}
      </Link>
    </li>
  );
}
