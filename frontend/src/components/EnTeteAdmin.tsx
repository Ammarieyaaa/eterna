"use client";

import Link from "next/link";
import type { Utilisateur } from "@/lib/utilisateur";
import { Avatar } from "./Avatar";
import { seDeconnecter } from "./deconnexion";
import { Logo } from "./Logo";

/**
 * Barre haute de l'espace admin. Sur grand écran (≥ 1024 px) la maquette D1 place le logo,
 * le compte et « Se déconnecter » dans le menu de gauche : cette barre ne s'affiche qu'en dessous.
 */
export function EnTeteAdmin({ utilisateur, className }: { utilisateur: Utilisateur; className?: string }) {
  return (
    <header className={className}>
      <div className="flex h-16 items-center gap-4 border-b border-bordure bg-fond px-6">
        <Logo href="/admin" libelle="Eterna, administration" />
        <span className="hidden text-petit font-medium text-secondaire sm:inline">Équipe Eterna</span>
        <div className="flex-1" />
        <Link href="/" className="rounded-sm text-petit font-medium text-secondaire hover:text-encre">
          Voir le site
        </Link>
        <button type="button" onClick={seDeconnecter} className="rounded-sm text-petit font-medium text-secondaire hover:text-encre">
          Se déconnecter
        </button>
        <span title={utilisateur.nom}>
          <Avatar nom={utilisateur.nom} ton="clair" />
          <span className="sr-only">Compte : {utilisateur.nom}</span>
        </span>
      </div>
    </header>
  );
}
