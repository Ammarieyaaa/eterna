"use client";

import { Lock } from "lucide-react";
import { seDeconnecter } from "./deconnexion";

/** Entrée « Se déconnecter » en bas d'un menu de gauche. */
export function BoutonDeconnexionMenu() {
  return (
    <button
      type="button"
      onClick={seDeconnecter}
      className="flex items-center gap-2.5 rounded-lg py-2.5 pr-2 pl-3 text-left text-corps text-encre hover:bg-sureleve/60"
    >
      <Lock aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.5} />
      Se déconnecter
    </button>
  );
}
