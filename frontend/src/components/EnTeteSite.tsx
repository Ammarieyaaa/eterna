"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { LienBouton } from "./Bouton";
import { ChampRecherche } from "./ChampRecherche";
import { Logo } from "./Logo";
import { BoutonTheme } from "./BoutonTheme";
import { MenuCompte } from "./MenuCompte";
import { SelecteurLangue } from "./SelecteurLangue";

type Props = {
  utilisateur: Utilisateur | null;
  /** Barre de recherche ; par défaut masquée sur l'accueil, qui a sa propre grande barre. */
  afficherRecherche?: boolean;
};

/**
 * En-tête du site créateur (maquettes B1 à B11, composant « En-tête », nœud 56:2747) :
 * logo, barre de recherche (sauf sur l'accueil), puis :
 * - visiteur : rubriques de présentation, « Se connecter », « Créer un compte » ;
 * - connecté : un seul menu « Mon espace » (licences, demandes, factures, favoris, paramètres).
 * Sur l'accueil, il appartient à la salle de cinéma : voir EnTeteAccueil.
 */
export function EnTeteSite({ utilisateur, afficherRecherche }: Props) {
  const chemin = usePathname();
  const accueil = chemin === "/";
  const recherche = afficherRecherche ?? !accueil;
  const t = useTranslations("navigation");

  // Hors accueil, seulement « Explorer » : « Comment ça marche » et « Pour les archiveurs »
  // renvoyaient vers l'accueil depuis la recherche ; ils restent dans l'en-tête de l'accueil.
  const RUBRIQUES = [{ libelle: t("explorer"), href: "/recherche" }];

  if (accueil && !recherche) return <EnTeteAccueil utilisateur={utilisateur} />;
  return (
    <header className="sticky top-0 z-20 border-b border-bordure bg-surface">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-6 lg:gap-8 lg:px-16">
        <Logo href="/" />
        {recherche && (
          <ChampRecherche
            taille="compact"
            libelle={t("rechercher_archives")}
            placeholder={t("rechercher_placeholder")}
            className="hidden w-full max-w-[420px] md:flex"
          />
        )}
        {/* Rubriques de présentation, pour les visiteurs seulement. « Explorer » ferait doublon avec la recherche. */}
        {!utilisateur && (
          <nav aria-label="Rubriques" className={cx("hidden items-center gap-6", recherche ? "xl:flex" : "lg:flex")}>
            {RUBRIQUES.filter((r) => !recherche || r.href !== "/recherche").map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="lien-trace whitespace-nowrap rounded-sm text-corps text-secondaire hover:text-encre"
              >
                {r.libelle}
              </Link>
            ))}
          </nav>
        )}
        <div className="flex-1" />
        <SelecteurLangue />
        <BoutonTheme />
        {recherche && (
          <Link
            href="/recherche"
            aria-label={t("rechercher")}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-surface text-encre hover:bg-sureleve md:hidden"
          >
            <Search aria-hidden="true" className="size-5" strokeWidth={1.75} />
          </Link>
        )}
        {utilisateur ? (
          <MenuCompte utilisateur={utilisateur} />
        ) : (
          <>
            <Link
              href="/connexion"
              className="inline-flex items-center gap-2.5 whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline"
            >
              <span aria-hidden="true" className="point-rec" />
              {t("se_connecter")}
            </Link>
            <span className="hidden sm:inline-flex">
              <LienBouton href="/inscription" taille="petit">
                {t("creer_compte")}
              </LienBouton>
            </span>
          </>
        )}
      </div>
    </header>
  );
}

const LIEN_SALLE =
  "rounded-sm text-[13px] font-medium tracking-[0.08em] text-encre uppercase decoration-accent decoration-2 underline-offset-[8px] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-encre";

/**
 * En-tête de l'accueil, dans la salle de cinéma : posé sur la page (pas de barre à part),
 * cadré par des coins de viseur, rubriques réparties sur toute la largeur, « ● Se connecter »
 * dans le coin. Dès qu'on fait défiler la page, il prend le fond du mode choisi (clair ou sombre), pour rester lisible.
 */
function EnTeteAccueil({ utilisateur }: { utilisateur: Utilisateur | null }) {
  const [defile, setDefile] = useState(false);
  const t = useTranslations("navigation");

  const RUBRIQUES = [
    { libelle: t("explorer"), href: "/recherche" },
    { libelle: t("comment_ca_marche"), href: "/#titre-etapes" },
    { libelle: t("pour_les_archiveurs"), href: "/#titre-archiveurs" },
  ];

  useEffect(() => {
    const suivre = () => setDefile(window.scrollY > 24);
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    return () => window.removeEventListener("scroll", suivre);
  }, []);

  return (
    <header
      className={cx(
        "fixed inset-x-0 top-0 z-30 text-encre transition-[background-color,backdrop-filter] duration-300",
        defile && "backdrop-blur-md",
      )}
      // Au défilement, le fond de la page (clair ou sombre selon le mode), un peu transparent.
      style={{
        backgroundColor: defile ? "color-mix(in srgb, var(--color-fond) 88%, transparent)" : "transparent",
      }}
    >
      {/* Coins de viseur du haut, jumeaux de ceux du bas (inset-4, 32 px) : de courts angles dans les coins
          de l'écran, assez loin du logo et du bouton de compte pour ne jamais les toucher. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-4 left-4 hidden size-8 border-t-[1.5px] border-l-[1.5px] border-encre/50 sm:block"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-4 right-4 hidden size-8 border-t-[1.5px] border-r-[1.5px] border-encre/50 sm:block"
      />

      <div className="mx-auto flex h-[88px] max-w-[1440px] items-center gap-3 px-4 sm:gap-6 sm:px-12 lg:px-16">
        <Logo href="/" symboleSeul />

        <nav aria-label="Rubriques" className="hidden flex-1 items-center justify-evenly lg:flex">
          {RUBRIQUES.map((r) => (
            <Link key={r.href} href={r.href} className={LIEN_SALLE}>
              {r.libelle}
            </Link>
          ))}
          {!utilisateur && (
            <Link href="/inscription" className={LIEN_SALLE}>
              {t("creer_compte")}
            </Link>
          )}
        </nav>
        <div className="flex-1 lg:hidden" />

        <SelecteurLangue />
        <BoutonTheme className="text-encre/80" />
        {utilisateur ? (
          <MenuCompte utilisateur={utilisateur} />
        ) : (
          <Link href="/connexion" className={cx(LIEN_SALLE, "inline-flex items-center gap-3")}>
            <span aria-hidden="true" className="point-rec" />
            {t("se_connecter")}
          </Link>
        )}
      </div>
    </header>
  );
}
