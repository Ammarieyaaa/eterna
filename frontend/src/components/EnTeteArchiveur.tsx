import Link from "next/link";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { ChampRecherche } from "./ChampRecherche";
import { Logo } from "./Logo";
import { BoutonTheme } from "./BoutonTheme";
import { MenuCompte } from "./MenuCompte";
import { SelecteurLangue } from "./SelecteurLangue";

/**
 * En-tête de l'espace archiveur (maquettes C1 à C13) : logo vers C1, « Espace archiveur »,
 * recherche dans ses archives (vers C2), « Voir le site », compte de l'archiveur (menu).
 */
export function EnTeteArchiveur({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  const nom = utilisateur.organisation?.trim() || utilisateur.nom;
  const t = useTranslations("en_tete");
  return (
    <header className={cx("border-b border-bordure bg-fond lg:col-start-2 lg:row-start-1", className)}>
      <div className="flex h-[72px] items-center gap-4 px-6 lg:gap-6 lg:px-12">
        <Logo href="/archiveur" libelle="Eterna, tableau de bord" className="lg:hidden" />
        <ChampRecherche
          taille="compact"
          action="/archiveur/archives"
          libelle={t("rechercher_archives")}
          placeholder={t("rechercher_archives")}
          className="hidden w-full max-w-[260px] lg:flex xl:max-w-[420px]"
        />
        <div className="flex-1" />
        <Link href="/" className="hidden whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline sm:inline">
          {t("voir_site")}
        </Link>
        <SelecteurLangue />
        <BoutonTheme />
        <MenuCompte utilisateur={utilisateur} libelle={nom} />
      </div>
    </header>
  );
}
