"use client";

import { useId, type ComponentProps } from "react";
import { cx } from "@/lib/classes";

type Props = Omit<ComponentProps<"input">, "type" | "id"> & {
  libelle: React.ReactNode;
  aide?: string;
  id?: string;
};

/** Case à cocher native (clavier et lecteurs d'écran inclus), aux couleurs Eterna. */
export function CaseACocher({ libelle, aide, id, className, ...props }: Props) {
  const idAuto = useId();
  const idCase = id ?? idAuto;
  const idAide = aide ? `${idCase}-aide` : undefined;
  return (
    <div className={cx("flex items-start gap-3", className)}>
      <input
        id={idCase}
        type="checkbox"
        aria-describedby={idAide}
        className="mt-0.5 size-5 shrink-0 rounded accent-encre"
        {...props}
      />
      <div className="flex flex-col gap-0.5">
        <label htmlFor={idCase} className="text-corps text-encre">
          {libelle}
        </label>
        {aide && (
          <p id={idAide} className="text-petit text-secondaire">
            {aide}
          </p>
        )}
      </div>
    </div>
  );
}
