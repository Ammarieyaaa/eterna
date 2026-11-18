"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { LienBouton } from "./Bouton";
import { Logo } from "./Logo";
import { MenuCompte } from "./MenuCompte";

const NAVIGATION = [
  { libelle: "Explorer", href: "/recherche" },
  { libelle: "Collections", href: "/collections" },
  { libelle: "Pour les archiveurs", href: "/archiveurs" },
];

type Props = {
  utilisateur: Utilisateur | null;
  /** Bouton de recherche ; par défaut masqué sur l'accueil, qui a sa propre grande barre. */
  afficherRecherche?: boolean;
};

/** En-tête du site créateur (maquette « En-tête », nœud 56:2747). */
export function EnTeteSite({ utilisateur, afficherRecherche }: Props) {
  const chemin = usePathname();
  const recherche = afficherRecherche ?? chemin !== "/";
  return (
    <header className="sticky top-0 z-20 border-b border-bordure bg-fond">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-6 px-6 lg:gap-10 lg:px-16">
        <Logo href="/" />
        <nav aria-label="Navigation principale" className="hidden md:block">
          <ul className="flex gap-8 text-corps font-medium">
            {NAVIGATION.map((lien) => {
              const actif = chemin === lien.href || chemin.startsWith(`${lien.href}/`);
              return (
                <li key={lien.href}>
                  <Link
                    href={lien.href}
                    aria-current={actif ? "page" : undefined}
                    className={cx("rounded-sm hover:text-encre", actif ? "text-encre" : "text-secondaire")}
                  >
                    {lien.libelle}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex-1" />
        {recherche && (
          <Link
            href="/recherche"
            aria-label="Rechercher"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-encre hover:bg-sureleve"
          >
            <Search aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </Link>
        )}
        {utilisateur ? (
          <MenuCompte utilisateur={utilisateur} />
        ) : (
          <LienBouton href="/connexion" variante="secondaire" taille="petit">
            Se connecter
          </LienBouton>
        )}
      </div>
    </header>
  );
}
