import { FileCheck, Flag, LayoutGrid, NotebookText, Coins, User } from "lucide-react";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { Avatar } from "./Avatar";
import { BoutonDeconnexionMenu } from "./BoutonDeconnexionMenu";
import { ElementNavigation } from "./ElementNavigation";
import { Logo } from "./Logo";

const ICONE = { "aria-hidden": true, className: "size-5 shrink-0", strokeWidth: 1.5 } as const;

export type CompteursAdmin = {
  education?: number;
  archiveurs?: number;
  signalements?: number;
};

type Props = {
  utilisateur: Utilisateur;
  compteurs?: CompteursAdmin;
  className?: string;
};

/** Menu de gauche de l'espace admin (maquette D1, composant Navigation/Admin 57:2898). */
export function NavigationAdmin({ utilisateur, compteurs = {}, className }: Props) {
  const entrees = [
    { libelle: "Tableau de bord", href: "/admin", icone: <LayoutGrid {...ICONE} />, exact: true },
    { libelle: "Éducation", href: "/admin/education", icone: <FileCheck {...ICONE} />, compteur: compteurs.education },
    { libelle: "Archiveurs", href: "/admin/archiveurs", icone: <User {...ICONE} />, compteur: compteurs.archiveurs },
    { libelle: "Signalements", href: "/admin/signalements", icone: <Flag {...ICONE} />, compteur: compteurs.signalements },
    { libelle: "Finances", href: "/admin/finances", icone: <Coins {...ICONE} /> },
    { libelle: "Journal", href: "/admin/journal", icone: <NotebookText {...ICONE} /> },
  ];
  return (
    <aside className={cx("flex flex-col gap-1 border-b border-bordure bg-surface px-4 py-2 lg:border-r lg:border-b-0 lg:py-6", className)}>
      <div className="hidden flex-col gap-1.5 px-2 pb-5 lg:flex">
        <Logo href="/admin" libelle="Eterna, administration" className="self-start" />
        <p className="text-petit font-medium text-secondaire">Administration</p>
      </div>
      <nav aria-label="Administration">
        <ul className="flex gap-1 overflow-x-auto lg:flex-col">
          {entrees.map((entree) => (
            <ElementNavigation key={entree.href} {...entree} styleCompteur="pastille" styleActif="carte" />
          ))}
        </ul>
      </nav>
      <div className="mt-auto hidden flex-col gap-1 lg:flex">
        <div className="flex items-center gap-2.5 px-2 py-2.5">
          <Avatar nom={utilisateur.nom} ton="clair" />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-corps font-medium text-encre">{utilisateur.nom}</span>
            <span className="text-petit text-secondaire">{utilisateur.fonction ?? "Équipe Eterna"}</span>
          </span>
        </div>
        <BoutonDeconnexionMenu />
      </div>
    </aside>
  );
}
