import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { cx } from "@/lib/classes";
import { useTranslations } from "next-intl";
import { useFormats } from "@/lib/formats";
import type { ResultatRecherche } from "@/lib/recherche";
import { BoutonFavori } from "./BoutonFavori";
import { PhraseTrouvee } from "./PhraseTrouvee";

type Props = {
  resultat: ResultatRecherche;
  connecte: boolean;
  favori?: boolean;
  /** Page où revenir après une connexion demandée par le favori. */
  retour: string;
  className?: string;
};

/** Une séquence dans une liste (B1, B2, similaires de B3). Clic → fiche séquence. */
export function Resultat({ resultat: r, connecte, favori = false, retour, className }: Props) {
  const t = useTranslations("resultat");
  const f = useFormats();
  const titre = r.titre ?? t("sans_titre");
  return (
    <article
      className={cx(
        "relative grid grid-cols-[120px_1fr] gap-x-5 gap-y-3 border-b border-bordure py-5 sm:grid-cols-[170px_1fr_auto]",
        className,
      )}
    >
      <div className="aspect-[16/9] overflow-hidden rounded-md bg-sureleve">
        {r.vignette && (
          // Vignette renvoyée par l'API (lien signé) : jamais d'image dans le dépôt.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.vignette} alt="" className="size-full object-cover" />
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-h3 font-medium text-encre">
          <Link
            href={`/sequences/${r.id}`}
            className="after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-encre"
          >
            {titre}
          </Link>
        </h3>
        <p className="font-narrow text-meta text-secondaire">{f.meta(r)}</p>
        {r.phrase && <PhraseTrouvee phrase={r.phrase} mots={r.mots_communs} className="mt-1" />}
        {r.accord_personnes && (
          <p className="mt-1 inline-flex items-center gap-1.5 text-petit text-secondaire">
            <ShieldCheck aria-hidden="true" className="size-4 text-succes" strokeWidth={1.75} />
            {t("accord_personnes")}
          </p>
        )}
      </div>

      <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-1 sm:flex-col sm:items-end sm:justify-start">
        <BoutonFavori
          sequenceId={r.id}
          titre={titre}
          connecte={connecte}
          actif={favori}
          retour={retour}
          className="relative z-10 order-last sm:order-first"
        />
        <div className="text-end">
          {r.prix_des !== null && (
            <p className="text-corps font-medium text-encre">{t("des", { prix: f.prix(r.prix_des) })}</p>
          )}
          {r.gratuit_education && <p className="text-petit text-secondaire">{t("gratuit_education")}</p>}
        </div>
      </div>
    </article>
  );
}
