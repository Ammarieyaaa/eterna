import { cx } from "@/lib/classes";

export type EtatBadge = "valide" | "non-relu" | "bloque" | "en-traitement" | "neutre";

const LIBELLES: Record<EtatBadge, string> = {
  valide: "Validé",
  "non-relu": "Non relu",
  bloque: "Bloqué",
  "en-traitement": "En traitement",
  neutre: "",
};

const POINTS: Record<EtatBadge, string | null> = {
  valide: "bg-succes",
  "non-relu": "bg-alerte",
  bloque: "bg-erreur", // rouge autorisé : « Bloqué »
  "en-traitement": "bg-alerte",
  neutre: null,
};

type Props = {
  etat?: EtatBadge;
  /** Texte affiché ; par défaut, le libellé de l'état. Obligatoire pour « neutre ». */
  children?: React.ReactNode;
  className?: string;
};

/** Pastille d'état : un point coloré et un libellé (la couleur ne porte jamais seule l'information). */
export function Badge({ etat = "neutre", children, className }: Props) {
  const point = POINTS[etat];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full bg-sureleve px-2.5 py-1 text-petit font-medium text-encre",
        className,
      )}
    >
      {point && <span aria-hidden="true" className={cx("size-1.5 shrink-0 rounded-full", point)} />}
      {children ?? LIBELLES[etat]}
    </span>
  );
}
