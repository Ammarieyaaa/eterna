"use client";

import { Bookmark, FileText, GraduationCap, KeyRound, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import { ElementNavigation } from "./ElementNavigation";
import { Logo } from "./Logo";
import { LiensInformation } from "./PiedDePage";

const ICONE = { "aria-hidden": true, className: "size-5 shrink-0", strokeWidth: 1.5 } as const;

/** Rubriques de Mon espace : le tableau de bord, puis une rubrique par `?onglet=`. */
export const RUBRIQUES_CREATEUR = [
  { onglet: null, libelleKey: "tableau_de_bord", href: "/mon-espace", icone: <LayoutGrid {...ICONE} /> },
  { onglet: "licences", libelleKey: "mes_licences", href: "/mon-espace?onglet=licences", icone: <KeyRound {...ICONE} /> },
  {
    onglet: "demandes",
    libelleKey: "demandes_education",
    href: "/mon-espace?onglet=demandes",
    icone: <GraduationCap {...ICONE} />,
  },
  { onglet: "factures", libelleKey: "factures", href: "/mon-espace?onglet=factures", icone: <FileText {...ICONE} /> },
  { onglet: "favoris", libelleKey: "favoris", href: "/mon-espace?onglet=favoris", icone: <Bookmark {...ICONE} /> },
] as const;

/**
 * Menu de gauche de l'espace créateur, sur le modèle de l'espace archiveur (C1) : mêmes
 * entrées visuelles, rubriques propres au créateur.
 */
export function NavigationCreateur({ className }: { className?: string }) {
  const chemin = usePathname();
  const onglet = useSearchParams().get("onglet");
  const ici = chemin === "/mon-espace";
  const t = useTranslations("navigation_createur");
  return (
    <aside
      className={cx(
        "border-b border-bordure bg-surface lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start lg:border-b-0 lg:overflow-y-auto",
        className,
      )}
    >
      <div className="hidden h-[72px] shrink-0 items-center px-7 lg:flex">
        <Logo href="/mon-espace" libelle={t("logo")} />
      </div>
      <nav aria-label={t("aria")} className="px-4 py-2 lg:py-3">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {RUBRIQUES_CREATEUR.map((r) => (
            <ElementNavigation
              key={r.href}
              libelle={t(r.libelleKey)}
              href={r.href}
              icone={r.icone}
              styleCompteur="parentheses"
              styleActif="sureleve"
              actif={ici && (r.onglet === null ? !onglet : onglet === r.onglet)}
            />
          ))}
          <ElementNavigation
            libelle={t("parametres")}
            href="/compte/parametres"
            icone={<SlidersHorizontal {...ICONE} />}
            styleCompteur="parentheses"
            styleActif="sureleve"
          />
        </ul>
      </nav>
      <LiensInformation className="mt-auto hidden flex-col gap-2 px-7 py-6 lg:flex" />
    </aside>
  );
}
