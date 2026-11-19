import { User } from "lucide-react";
import { cx } from "@/lib/classes";

/**
 * Ovale avec l'icône de personne, posé dans le contour permanent du bouton de compte (MenuCompte, en-tête admin).
 * Décorative : le nom de la personne est affiché à côté, ou lu par les lecteurs d'écran.
 */
export function CompteOval({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex h-9 w-14 shrink-0 items-center justify-center rounded-full bg-sureleve text-encre",
        className,
      )}
    >
      <User className="size-5" strokeWidth={1.75} />
    </span>
  );
}
