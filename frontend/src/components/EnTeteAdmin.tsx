"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { BoutonTheme } from "./BoutonTheme";
import { CompteOval } from "./CompteOval";
import { seDeconnecter } from "./deconnexion";
import { Logo } from "./Logo";
import { SelecteurLangue } from "./SelecteurLangue";

/**
 * En-tête de l'espace admin (maquettes D1 à D6) : logo vers D1, « Équipe Eterna »,
 * « Voir le site », « Se déconnecter », compte du membre de l'équipe.
 */
export function EnTeteAdmin({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  const t = useTranslations("en_tete");
  return (
    <header className={cx("border-b border-bordure bg-fond lg:col-start-2 lg:row-start-1", className)}>
      <div className="flex h-[72px] items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:gap-6 lg:px-12">
        <Logo href="/admin" libelle="Eterna, tableau de bord de l'équipe" className="lg:hidden" />
        <div className="flex-1" />
        <Link href="/" className="hidden whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline sm:inline">
          {t("voir_site")}
        </Link>
        <SelecteurLangue />
        <BoutonTheme />
        <button type="button" onClick={seDeconnecter} className="whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline">
          {t("se_deconnecter")}
        </button>
        {/* Même contour permanent que le bouton de compte du site et de l'espace archiveur. */}
        <span className="flex items-center gap-2.5 rounded-full border border-bordure-forte bg-surface p-1 sm:pr-3.5">
          <CompteOval />
          <span className="hidden text-corps font-medium text-encre sm:inline">{utilisateur.nom}</span>
        </span>
      </div>
    </header>
  );
}
