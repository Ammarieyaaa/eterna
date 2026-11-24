import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { cx } from "@/lib/classes";
import { ROUTES_ETAPES, useNomEtape, type EtapeVerification } from "@/lib/verification";

type Props = {
  titreArchive: string;
  etapes: EtapeVerification[];
  /** Étape affichée ; « signature » pour C10. */
  actuelle: string;
  className?: string;
};

/** En-tête de vérification (C5 à C10) : « Vérification de « … » », fil d'étapes, « Enregistrer et quitter ». */
export function FilVerification({ titreArchive, etapes, actuelle, className }: Props) {
  const t = useTranslations("fil_verification");
  const nomEtape = useNomEtape();
  // Seules les étapes qui ont un écran (la transcription se confirme à la signature, C10).
  const fil = [
    ...etapes.filter((e) => e.requise && ROUTES_ETAPES[e.etape]).map((e) => ({ ...e, libelle: nomEtape.verification(e) })),
    { etape: "signature", libelle: t("signature"), validee: false },
  ];
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-petit text-secondaire">{t("verification_de", { titre: titreArchive })}</p>
        <Link href="/archiveur/archives" className="text-petit text-encre underline hover:no-underline">
          {t("enregistrer_quitter")}
        </Link>
      </div>
      <ol aria-label={t("etapes")} className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-3">
        {fil.map((e, i) => {
          const courante = e.etape === actuelle;
          return (
            <li key={e.etape} className="flex items-center gap-3" aria-current={courante ? "step" : undefined}>
              {i > 0 && <span aria-hidden="true" className="hidden h-px w-10 bg-bordure-forte lg:block" />}
              <span
                aria-hidden="true"
                className={cx(
                  "inline-flex size-6 items-center justify-center rounded-full text-legende font-medium",
                  e.validee ? "bg-encre text-inverse" : "border border-encre text-encre",
                )}
              >
                {e.validee ? <Check className="size-3.5" strokeWidth={2.5} /> : i + 1}
              </span>
              <span className={cx("text-petit", courante ? "font-semibold text-encre" : "text-encre")}>
                {e.libelle}
                <span className="sr-only">{e.validee ? ` ${t("validee")}` : courante ? ` ${t("actuelle")}` : ""}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
