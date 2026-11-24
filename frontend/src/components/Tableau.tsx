import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";

export type Colonne<T> = {
  cle: string;
  titre: string;
  /** Contenu de la cellule ; par défaut, la propriété `cle` de la ligne. */
  rendu?: (ligne: T) => React.ReactNode;
  alignement?: "gauche" | "droite";
  /** Masque le titre visuellement (il reste lu par les lecteurs d'écran). */
  titreMasque?: boolean;
  className?: string;
};

type Props<T> = {
  colonnes: Colonne<T>[];
  lignes: T[];
  cleLigne: (ligne: T) => string;
  /** Légende du tableau, lue par les lecteurs d'écran. */
  legende: string;
  /** Message quand il n'y a aucune ligne. */
  messageVide?: string;
  className?: string;
};

/** Tableau de données (C1, C2, D1…) : en-têtes discrets, lignes séparées par un filet. */
export function Tableau<T>({ colonnes, lignes, cleLigne, legende, messageVide, className }: Props<T>) {
  const t = useTranslations("commun");
  return (
    <div className={cx("w-full overflow-x-auto", className)}>
      <table className="w-full border-collapse text-start">
        <caption className="sr-only">{legende}</caption>
        <thead>
          <tr>
            {colonnes.map((colonne) => (
              <th
                key={colonne.cle}
                scope="col"
                className={cx(
                  "px-2 pb-3 text-legende font-normal text-secondaire",
                  colonne.alignement === "droite" && "text-end",
                  colonne.className,
                )}
              >
                <span className={colonne.titreMasque ? "sr-only" : undefined}>{colonne.titre}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lignes.length === 0 ? (
            <tr className="border-t border-bordure">
              <td colSpan={colonnes.length} className="px-2 py-8 text-center text-corps text-secondaire">
                {messageVide ?? t("rien_a_afficher")}
              </td>
            </tr>
          ) : (
            lignes.map((ligne) => (
              <tr key={cleLigne(ligne)} className="border-t border-bordure">
                {colonnes.map((colonne) => (
                  <td
                    key={colonne.cle}
                    className={cx(
                      "px-2 py-2 align-middle text-petit text-encre",
                      colonne.alignement === "droite" && "text-end",
                      colonne.className,
                    )}
                  >
                    {colonne.rendu
                      ? colonne.rendu(ligne)
                      : String((ligne as Record<string, unknown>)[colonne.cle] ?? "")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
