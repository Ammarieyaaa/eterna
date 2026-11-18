import { Archive, Check, FileText, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { cx } from "@/lib/classes";
import { ElementNavigation } from "./ElementNavigation";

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
    <aside className={cx("border-b border-bordure bg-surface lg:border-r lg:border-b-0", className)}>
      <nav aria-label="Espace archiveur" className="px-4 py-2 lg:sticky lg:top-[72px] lg:py-7">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {entrees.map((entree) => (
            <ElementNavigation key={entree.href} {...entree} styleCompteur="parentheses" styleActif="sureleve" />
          ))}
        </ul>
      </nav>
    </aside>
  );
}
