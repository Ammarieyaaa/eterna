"use client";

import Link from "next/link";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { Avatar } from "./Avatar";
import { seDeconnecter } from "./deconnexion";
import { Logo } from "./Logo";

/**
 * En-tête de l'espace admin (maquettes D1 à D6) : logo vers D1, « Équipe Eterna »,
 * « Voir le site », « Se déconnecter », compte du membre de l'équipe.
 */
export function EnTeteAdmin({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  return (
    <header className={cx("border-b border-bordure bg-fond", className)}>
      <div className="flex h-[72px] items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:gap-6">
        <Logo href="/admin" libelle="Eterna, tableau de bord de l'équipe" />
        <span className="hidden whitespace-nowrap border-l border-bordure pl-5 text-petit text-secondaire sm:inline">Équipe Eterna</span>
        <div className="flex-1" />
        <Link href="/" className="hidden whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline sm:inline">
          Voir le site
        </Link>
        <button type="button" onClick={seDeconnecter} className="whitespace-nowrap rounded-sm text-corps font-medium text-encre hover:underline">
          Se déconnecter
        </button>
        <span className="flex items-center gap-2.5">
          <Avatar nom={utilisateur.nom} />
          <span className="hidden text-corps font-medium text-encre sm:inline">{utilisateur.nom}</span>
        </span>
      </div>
    </header>
  );
}
