import { Search } from "lucide-react";
import { cx } from "@/lib/classes";
import { classesBouton, type VarianteBouton } from "./Bouton";

type Props = {
  /** Page de résultats (formulaire GET). */
  action?: string;
  /** Nom accessible du champ. */
  libelle?: string;
  placeholder?: string;
  valeur?: string;
  /** « grand » : barre de l'accueil avec bouton Chercher ; « compact » : en-têtes. */
  taille?: "grand" | "compact";
  /** Couleur du bouton « Chercher » (barre « grand »). */
  bouton?: VarianteBouton;
  className?: string;
};

/** Barre de recherche en langage naturel. Fonctionne sans JavaScript (formulaire GET). */
export function ChampRecherche({
  action = "/recherche",
  libelle = "Rechercher dans les archives",
  placeholder = "un marché à Dakar en 1974",
  valeur,
  taille = "grand",
  bouton = "primaire",
  className,
}: Props) {
  const grand = taille === "grand";
  return (
    <form
      role="search"
      action={action}
      method="get"
      className={cx(
        "flex items-center gap-3 rounded-full bg-surface focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-encre",
        grand ? "h-14 pr-1.5 pl-5" : "h-10 pr-1 pl-4",
        className,
      )}
    >
      <Search aria-hidden="true" className="size-5 shrink-0 text-secondaire" strokeWidth={1.75} />
      <label className="sr-only" htmlFor={`recherche-${taille}`}>
        {libelle}
      </label>
      <input
        id={`recherche-${taille}`}
        type="search"
        name="q"
        defaultValue={valeur}
        placeholder={placeholder}
        className={cx(
          "min-w-0 flex-1 bg-transparent text-encre placeholder:text-secondaire focus:outline-none",
          grand ? "text-corps" : "text-petit",
        )}
      />
      {grand && (
        <button type="submit" className={classesBouton(bouton, "petit")}>
          Chercher
        </button>
      )}
    </form>
  );
}
