import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";

/**
 * Aperçu d'une séquence pour l'archiveur (C5, C6) : la vidéo elle-même, plutôt qu'un
 * rectangle vide, pour reconnaître la séquence. Rien n'est chargé avant la lecture.
 */
export function ApercuSequence({
  apercu,
  vignette,
  libelle,
  className,
}: {
  apercu?: string | null;
  vignette?: string | null;
  libelle: string;
  className?: string;
}) {
  const t = useTranslations("commun");
  const base = cx("aspect-[16/9] w-full rounded-md bg-sureleve object-cover", className);
  if (apercu) {
    return (
      <video
        className={cx(base, "bg-ecran")}
        src={apercu}
        poster={vignette ?? undefined}
        controls
        preload={vignette ? "none" : "metadata"}
        aria-label={libelle}
        onClick={(e) => e.stopPropagation()}
      />
    );
  }
  if (vignette) {
    // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
    return <img className={base} src={vignette} alt={libelle} />;
  }
  return (
    <div className={cx(base, "flex items-center justify-center")}>
      <span className="text-meta text-secondaire">{t("apercu_en_preparation")}</span>
    </div>
  );
}
