import { cx } from "@/lib/classes";
import { decouperPhrase } from "@/lib/recherche";

type Props = {
  phrase: string;
  /** Mots communs avec la recherche, tels qu'écrits dans la phrase : mis en gras. */
  mots?: string[];
  className?: string;
};

/** Parole citée (Newsreader), « pourquoi ce résultat » : mots communs en gras. */
export function PhraseTrouvee({ phrase, mots = [], className }: Props) {
  return (
    <q className={cx("font-parole text-parole-petite text-secondaire", className)}>
      {decouperPhrase(phrase, mots).map((morceau, i) =>
        morceau.gras ? (
          <strong key={i} className="font-semibold text-encre">
            {morceau.texte}
          </strong>
        ) : (
          <span key={i}>{morceau.texte}</span>
        ),
      )}
    </q>
  );
}
