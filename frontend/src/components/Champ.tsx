"use client";

import { useId, type ComponentProps } from "react";
import { cx } from "@/lib/classes";

type Props = Omit<ComponentProps<"input">, "id"> & {
  libelle: string;
  /** Texte d'aide sous le champ. */
  aide?: string;
  /** Message d'erreur : affiché en rouge et annoncé aux lecteurs d'écran. */
  erreur?: string;
  id?: string;
};

export const classesSaisie =
  "h-12 w-full rounded-lg border border-bordure-forte bg-fond px-4 text-corps text-encre placeholder:text-secondaire disabled:bg-surface disabled:text-secondaire aria-invalid:border-erreur";

/** Champ de saisie avec libellé, aide et erreur. */
export function Champ({ libelle, aide, erreur, id, className, ...props }: Props) {
  const idAuto = useId();
  const idChamp = id ?? idAuto;
  const idAide = aide ? `${idChamp}-aide` : undefined;
  const idErreur = erreur ? `${idChamp}-erreur` : undefined;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={idChamp} className="text-petit font-medium text-encre">
        {libelle}
      </label>
      <input
        id={idChamp}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={cx(idAide, idErreur) || undefined}
        className={classesSaisie}
        {...props}
      />
      {aide && (
        <p id={idAide} className="text-petit text-secondaire">
          {aide}
        </p>
      )}
      {erreur && (
        <p id={idErreur} className="text-petit text-erreur">
          {erreur}
        </p>
      )}
    </div>
  );
}
