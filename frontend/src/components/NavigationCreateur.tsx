"use client";

import { Bookmark, FileText, GraduationCap, KeyRound, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { cx } from "@/lib/classes";
import { ElementNavigation } from "./ElementNavigation";
import { Logo } from "./Logo";
import { LiensInformation } from "./PiedDePage";

const ICONE = { "aria-hidden": true, className: "size-5 shrink-0", strokeWidth: 1.5 } as const;

/** Rubriques de Mon espace : le tableau de bord, puis une rubrique par `?onglet=`. */
export const RUBRIQUES_CREATEUR = [
  { onglet: null, libelle: "Tableau de bord", href: "/mon-espace", icone: <LayoutGrid {...ICONE} /> },
  { onglet: "licences", libelle: "Mes licences", href: "/mon-espace?onglet=licences", icone: <KeyRound {...ICONE} /> },
  {
    onglet: "demandes",
    libelle: "Demandes éducation",
    href: "/mon-espace?onglet=demandes",
    icone: <GraduationCap {...ICONE} />,
  },
  { onglet: "factures", libelle: "Factures", href: "/mon-espace?onglet=factures", icone: <FileText {...ICONE} /> },
  { onglet: "favoris", libelle: "Favoris", href: "/mon-espace?onglet=favoris", icone: <Bookmark {...ICONE} /> },
] as const;

/**
 * Menu de gauche de l'espace créateur, sur le modèle de l'espace archiveur (C1) : mêmes
 * entrées visuelles, rubriques propres au créateur.
 */
export function NavigationCreateur({ className }: { className?: string }) {
  const chemin = usePathname();
  const onglet = useSearchParams().get("onglet");
  const ici = chemin === "/mon-espace";
  return (
    <aside
      className={cx(
        "border-b border-bordure bg-surface lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start lg:border-b-0 lg:overflow-y-auto",
        className,
      )}
    >
      <div className="hidden h-[72px] shrink-0 items-center px-7 lg:flex">
        <Logo href="/mon-espace" libelle="Eterna, mon espace" />
      </div>
      <nav aria-label="Mon espace" className="px-4 py-2 lg:py-3">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {RUBRIQUES_CREATEUR.map((r) => (
            <ElementNavigation
              key={r.href}
              libelle={r.libelle}
              href={r.href}
              icone={r.icone}
              styleCompteur="parentheses"
              styleActif="sureleve"
              actif={ici && (r.onglet === null ? !onglet : onglet === r.onglet)}
            />
          ))}
          <ElementNavigation
            libelle="Paramètres"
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
