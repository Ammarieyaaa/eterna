import Link from "next/link";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { ChampRecherche } from "./ChampRecherche";
import { Logo } from "./Logo";
import { MenuCompte } from "./MenuCompte";

/**
 * En-tête de l'espace archiveur (maquettes C1 à C13) : logo vers C1, « Espace archiveur »,
 * recherche dans ses archives (vers C2), « Voir le site », compte de l'archiveur (menu).
 */
export function EnTeteArchiveur({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  const nom = utilisateur.organisation?.trim() || utilisateur.nom;
  return (
    <header className={cx("border-b border-bordure bg-fond", className)}>
      <div className="flex h-[72px] items-center gap-4 px-6 lg:gap-6 lg:px-6">
        <Logo href="/archiveur" libelle="Eterna, tableau de bord" />
        <span className="hidden whitespace-nowrap border-l border-bordure pl-5 text-petit text-secondaire sm:inline">Espace archiveur</span>
        <ChampRecherche
          taille="compact"
          action="/archiveur/archives"
          libelle="Rechercher dans mes archives"
          placeholder="Rechercher dans mes archives"
          className="hidden w-full max-w-[260px] lg:flex xl:max-w-[360px]"
        />
        <div className="flex-1" />
        <Link href="/" className="hidden whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline sm:inline">
          Voir le site
        </Link>
        <MenuCompte utilisateur={utilisateur} libelle={nom} />
      </div>
    </header>
  );
}
