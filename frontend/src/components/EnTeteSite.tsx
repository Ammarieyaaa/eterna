"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Utilisateur } from "@/lib/utilisateur";
import { LienBouton } from "./Bouton";
import { ChampRecherche } from "./ChampRecherche";
import { Logo } from "./Logo";
import { MenuCompte } from "./MenuCompte";

type Props = {
  utilisateur: Utilisateur | null;
  /** Barre de recherche ; par défaut masquée sur l'accueil, qui a sa propre grande barre. */
  afficherRecherche?: boolean;
};

/**
 * En-tête du site créateur (maquettes B1 à B11, composant « En-tête », nœud 56:2747) :
 * logo, barre de recherche (sauf sur l'accueil), « Mes licences », menu du compte.
 */
export function EnTeteSite({ utilisateur, afficherRecherche }: Props) {
  const chemin = usePathname();
  const recherche = afficherRecherche ?? chemin !== "/";
  return (
    <header className="sticky top-0 z-20 border-b border-bordure bg-fond">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-6 lg:gap-10 lg:px-16">
        <Logo href="/" />
        {recherche && (
          <ChampRecherche
            taille="compact"
            libelle="Rechercher dans les archives"
            placeholder="Rechercher une scène, un lieu, une langue"
            className="hidden w-full max-w-[420px] md:flex"
          />
        )}
        <div className="flex-1" />
        {recherche && (
          <Link
            href="/recherche"
            aria-label="Rechercher"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-encre hover:bg-sureleve md:hidden"
          >
            <Search aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </Link>
        )}
        {utilisateur ? (
          <>
            {utilisateur.role === "createur" && (
              <Link
                href="/mon-espace#licences"
                className="hidden rounded-sm text-corps font-medium text-encre hover:underline sm:inline"
              >
                Mes licences
              </Link>
            )}
            <MenuCompte utilisateur={utilisateur} />
          </>
        ) : (
          <>
            <Link href="/connexion" className="rounded-sm text-corps font-medium text-encre hover:underline">
              Se connecter
            </Link>
            <span className="hidden sm:inline-flex">
              <LienBouton href="/inscription" taille="petit">
                Créer un compte
              </LienBouton>
            </span>
          </>
        )}
      </div>
    </header>
  );
}
