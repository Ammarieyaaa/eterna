import { Coins, FileCheck, Flag, LayoutGrid, NotebookText, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import { Logo } from "./Logo";
import { ElementNavigation } from "./ElementNavigation";
import { LiensInformation } from "./PiedDePage";

const ICONE = { "aria-hidden": true, className: "size-5 shrink-0", strokeWidth: 1.5 } as const;

export type CompteursAdmin = {
  education?: number;
  archiveurs?: number;
  signalements?: number;
};

type Props = {
  compteurs?: CompteursAdmin;
  className?: string;
};

/**
 * Menu de gauche de l'espace admin (maquette D1, composant Navigation/Admin 57:2898) :
 * seulement les rubriques, avec ce qui attend une décision. Le compte est dans l'en-tête.
 */
export function NavigationAdmin({ compteurs = {}, className }: Props) {
  const t = useTranslations("navigation_admin");
  const entrees = [
    { libelle: t("tableau_de_bord"), href: "/admin", icone: <LayoutGrid {...ICONE} />, exact: true },
    { libelle: t("education"), href: "/admin/education", icone: <FileCheck {...ICONE} />, compteur: compteurs.education || undefined },
    { libelle: t("archiveurs"), href: "/admin/archiveurs", icone: <User {...ICONE} />, compteur: compteurs.archiveurs || undefined },
    { libelle: t("signalements"), href: "/admin/signalements", icone: <Flag {...ICONE} />, compteur: compteurs.signalements || undefined },
    { libelle: t("finances"), href: "/admin/finances", icone: <Coins {...ICONE} /> },
    { libelle: t("journal"), href: "/admin/journal", icone: <NotebookText {...ICONE} /> },
  ];
  return (
    <aside
      className={cx(
        "border-b border-bordure bg-surface lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:self-start lg:border-b-0 lg:overflow-y-auto",
        className,
      )}
    >
      <div className="hidden h-[72px] shrink-0 items-center px-7 lg:flex">
        <Logo href="/admin" libelle={t("logo")} />
      </div>
      <nav aria-label={t("aria")} className="px-4 py-2 lg:py-3">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {entrees.map((entree) => (
            <ElementNavigation key={entree.href} {...entree} styleCompteur="pastille" styleActif="carte" />
          ))}
        </ul>
      </nav>
      <LiensInformation className="mt-auto hidden flex-col gap-2 px-7 py-6 lg:flex" />
    </aside>
  );
}
