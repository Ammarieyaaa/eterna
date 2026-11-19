import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/classes";

export type VarianteBouton = "primaire" | "secondaire" | "rec";
export type TailleBouton = "petit" | "moyen";

const VARIANTES: Record<VarianteBouton, string> = {
  /** Action principale : sang-de-bœuf (accent) ; texte blanc en clair, sombre en mode sombre (AA). */
  primaire: "bg-accent text-sur-accent hover:bg-accent/90 disabled:bg-sureleve disabled:text-attenue",
  secondaire:
    "border border-bordure-forte bg-transparent text-encre hover:bg-sureleve disabled:text-attenue disabled:hover:bg-transparent",
  /** Action principale de la salle de cinéma (haut de l'accueil, toujours sombre) : l'accent, avec un halo. */
  rec: "bg-accent text-sur-accent shadow-[0_0_24px_-6px_var(--color-accent)] hover:bg-accent/90 disabled:bg-sureleve disabled:text-attenue",
};

const TAILLES: Record<TailleBouton, string> = {
  petit: "h-10 px-4 text-petit",
  moyen: "h-12 px-6 text-corps",
};

export function classesBouton(variante: VarianteBouton = "primaire", taille: TailleBouton = "moyen", className?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap disabled:cursor-not-allowed",
    // Comme dans la salle (accueil) : le bouton monte au survol et s'enfonce au clic.
    "transition-[color,background-color,box-shadow,transform] duration-150",
    "not-disabled:hover:-translate-y-px not-disabled:active:translate-y-px not-disabled:active:scale-[0.98] motion-reduce:transform-none",
    VARIANTES[variante],
    TAILLES[taille],
    className,
  );
}

type Commun = { variante?: VarianteBouton; taille?: TailleBouton };

/** Bouton d'action. Avec `href`, rend un lien qui a l'apparence d'un bouton. */
export function Bouton({ variante, taille, className, type = "button", ...props }: Commun & ComponentProps<"button">) {
  return <button type={type} className={classesBouton(variante, taille, className)} {...props} />;
}

export function LienBouton({ variante, taille, className, ...props }: Commun & ComponentProps<typeof Link>) {
  return <Link className={classesBouton(variante, taille, className)} {...props} />;
}
