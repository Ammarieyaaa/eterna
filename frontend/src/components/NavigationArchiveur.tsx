import { Archive, Check, FileText, LayoutGrid, SlidersHorizontal } from "lucide-react";
import Link from "next/link";

import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { Avatar } from "./Avatar";
import { ElementNavigation } from "./ElementNavigation";
import { Logo } from "./Logo";

const ICONE = { "aria-hidden": true, className: "size-5 shrink-0", strokeWidth: 1.5 } as const;

type Props = {
  utilisateur: Utilisateur;
  /** Séquences prêtes à vérifier. */
  aVerifier?: number;
  className?: string;
};

/** Menu de gauche de l'espace archiveur (maquette C1). */
export function NavigationArchiveur({ utilisateur, aVerifier, className }: Props) {
  const entrees = [
    { libelle: "Tableau de bord", href: "/archiveur", icone: <LayoutGrid {...ICONE} />, exact: true },
    { libelle: "Mes archives", href: "/archiveur/archives", icone: <Archive {...ICONE} /> },
    { libelle: "À vérifier", href: "/archiveur/a-verifier", icone: <Check {...ICONE} />, compteur: aVerifier },
    { libelle: "Revenus", href: "/archiveur/revenus", icone: <FileText {...ICONE} /> },
    { libelle: "Paramètres", href: "/archiveur/parametres", icone: <SlidersHorizontal {...ICONE} /> },
  ];
  return (
    <aside className={cx("flex flex-col gap-6 border-b border-bordure bg-surface px-4 py-2 lg:border-r lg:border-b-0 lg:py-6", className)}>
      <div className="hidden px-2 lg:block">
        <Logo href="/archiveur" libelle="Eterna, tableau de bord" />
      </div>
      <nav aria-label="Espace archiveur">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {entrees.map((entree) => (
            <ElementNavigation key={entree.href} {...entree} styleCompteur="parentheses" styleActif="sureleve" />
          ))}
        </ul>
      </nav>
      <Link
        href="/archiveur/parametres"
        className="mt-auto hidden items-center gap-2.5 rounded-lg px-2 py-2.5 hover:bg-sureleve/60 lg:flex"
      >
        <Avatar nom={utilisateur.nom} ton="clair" />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-corps font-medium text-encre">{utilisateur.nom}</span>
          <span className="text-petit text-secondaire">{utilisateur.fonction ?? "Archiveur"}</span>
        </span>
      </Link>
    </aside>
  );
}
