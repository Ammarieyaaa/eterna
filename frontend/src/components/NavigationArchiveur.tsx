import { Archive, Check, FileText, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { cx } from "@/lib/classes";
import { Logo } from "./Logo";
import { ElementNavigation } from "./ElementNavigation";
import { LiensInformation } from "./PiedDePage";

const ICONE = { "aria-hidden": true, className: "size-5 shrink-0", strokeWidth: 1.5 } as const;

type Props = {
  /** Archives prêtes à vérifier (« À vérifier (1) »). */
  aVerifier?: number;
  className?: string;
};

/**
 * Menu de gauche de l'espace archiveur (maquette C1) : seulement les rubriques.
 * Le logo et le compte (avec « Se déconnecter ») sont dans l'en-tête.
 */
export function NavigationArchiveur({ aVerifier, className }: Props) {
  const entrees = [
    { libelle: "Tableau de bord", href: "/archiveur", icone: <LayoutGrid {...ICONE} />, exact: true },
    { libelle: "Mes archives", href: "/archiveur/archives", icone: <Archive {...ICONE} /> },
    { libelle: "À vérifier", href: "/archiveur/a-verifier", icone: <Check {...ICONE} />, compteur: aVerifier || undefined },
    { libelle: "Revenus", href: "/archiveur/revenus", icone: <FileText {...ICONE} /> },
    { libelle: "Paramètres", href: "/archiveur/parametres", icone: <SlidersHorizontal {...ICONE} /> },
  ];
  return (
    <aside
      className={cx(
        "border-b border-bordure bg-surface lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start lg:border-b-0 lg:overflow-y-auto",
        className,
      )}
    >
      <div className="hidden h-[72px] shrink-0 items-center px-7 lg:flex">
        <Logo href="/archiveur" libelle="Eterna, tableau de bord" />
      </div>
      <nav aria-label="Espace archiveur" className="px-4 py-2 lg:py-3">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {entrees.map((entree) => (
            <ElementNavigation key={entree.href} {...entree} styleCompteur="parentheses" styleActif="sureleve" />
          ))}
        </ul>
      </nav>
      <LiensInformation className="mt-auto hidden flex-col gap-2 px-7 py-6 lg:flex" />
    </aside>
  );
}
