import Link from "next/link";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { BoutonTheme } from "./BoutonTheme";
import { ChampRecherche } from "./ChampRecherche";
import { Logo } from "./Logo";
import { MenuCompte } from "./MenuCompte";
import { SelecteurLangue } from "./SelecteurLangue";

/**
 * En-tête de l'espace créateur (Mon espace), sur le modèle de l'espace archiveur : logo
 * (mobile), recherche de séquences (B2), « Voir le site », thème, compte (menu).
 */
export function EnTeteCreateur({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  const t = useTranslations("en_tete");
  return (
    <header className={cx("border-b border-bordure bg-fond lg:col-start-2 lg:row-start-1", className)}>
      <div className="flex h-[72px] items-center gap-4 px-6 lg:gap-6 lg:px-12">
        <Logo href="/mon-espace" libelle={t("logo_createur")} className="lg:hidden" />
        <ChampRecherche
          taille="compact"
          action="/recherche"
          libelle={t("rechercher_sequences")}
          placeholder={t("rechercher_sequences")}
          className="hidden w-full max-w-[260px] lg:flex xl:max-w-[420px]"
        />
        <div className="flex-1" />
        <Link href="/" className="hidden whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline sm:inline">
          {t("voir_site")}
        </Link>
        <SelecteurLangue />
        <BoutonTheme />
        <MenuCompte utilisateur={utilisateur} libelle={utilisateur.nom} />
      </div>
    </header>
  );
}
