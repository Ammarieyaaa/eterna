import Link from "next/link";
import type { Utilisateur } from "@/lib/utilisateur";
import { Avatar } from "./Avatar";
import { ChampRecherche } from "./ChampRecherche";
import { Logo } from "./Logo";

/**
 * Barre haute de l'espace archiveur. Sur grand écran (≥ 1024 px) la maquette C1 place le logo
 * et le compte dans le menu de gauche : cette barre ne s'affiche alors qu'en dessous.
 */
export function EnTeteArchiveur({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  return (
    <header className={className}>
      <div className="flex h-16 items-center gap-4 border-b border-bordure bg-fond px-6">
        <Logo href="/archiveur" libelle="Eterna, tableau de bord" />
        <span className="hidden text-petit font-medium text-secondaire sm:inline">Espace archiveur</span>
        <ChampRecherche
          taille="compact"
          action="/archiveur/archives"
          libelle="Rechercher dans mes archives"
          placeholder="Rechercher dans mes archives"
          className="ml-auto hidden w-72 md:flex"
        />
        <Link href="/" className="ml-auto rounded-sm text-petit font-medium text-secondaire hover:text-encre md:ml-0">
          Voir le site
        </Link>
        <Link href="/archiveur/parametres" aria-label={`${utilisateur.nom}, paramètres`} className="rounded-full">
          <Avatar nom={utilisateur.nom} ton="clair" />
        </Link>
      </div>
    </header>
  );
}
