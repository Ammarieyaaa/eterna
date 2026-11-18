import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/classes";

export type VarianteBouton = "primaire" | "secondaire";
export type TailleBouton = "petit" | "moyen";

const VARIANTES: Record<VarianteBouton, string> = {
  primaire: "bg-encre text-inverse hover:bg-encre/90 disabled:bg-bordure-forte disabled:text-secondaire",
  secondaire:
    "border border-bordure-forte bg-fond text-encre hover:bg-surface disabled:text-attenue disabled:hover:bg-fond",
};

const TAILLES: Record<TailleBouton, string> = {
  petit: "h-10 px-4 text-petit",
  moyen: "h-12 px-6 text-corps",
};

export function classesBouton(variante: VarianteBouton = "primaire", taille: TailleBouton = "moyen", className?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed",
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
