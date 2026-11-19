"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { Avatar } from "./Avatar";
import { seDeconnecter } from "./deconnexion";

export const ENTREES_MENU_COMPTE = [
  { libelle: "Mon espace", href: "/mon-espace" },
  { libelle: "Mes licences", href: "/mon-espace#licences" },
  { libelle: "Mes demandes", href: "/mon-espace#demandes" },
  { libelle: "Paramètres du compte", href: "/compte/parametres" },
] as const;

/** Entrées du menu selon le rôle : chacun retrouve son espace depuis n'importe quelle page. */
export const ENTREES_PAR_ROLE: Record<Utilisateur["role"], ReadonlyArray<{ libelle: string; href: string }>> = {
  createur: ENTREES_MENU_COMPTE,
  archiveur: [
    { libelle: "Espace archiveur", href: "/archiveur" },
    { libelle: "Mes archives", href: "/archiveur/archives" },
    { libelle: "Revenus", href: "/archiveur/revenus" },
    { libelle: "Paramètres", href: "/archiveur/parametres" },
  ],
  admin: [
    { libelle: "Espace équipe Eterna", href: "/admin" },
    { libelle: "Journal", href: "/admin/journal" },
  ],
};

const classesEntree = "flex w-full rounded-lg px-3 py-2.5 text-left text-corps text-encre hover:bg-surface focus-visible:bg-surface";

type Props = {
  utilisateur: Utilisateur;
  /** Texte du bouton : « Mon espace » sur le site, le nom de l'organisation dans l'espace archiveur. */
  libelle?: string;
};

/** Bouton « Mon espace » et son menu (maquette En-tête, variante Menu=Ouvert). */
export function MenuCompte({ utilisateur, libelle = "Mon espace" }: Props) {
  const entrees = ENTREES_PAR_ROLE[utilisateur.role] ?? ENTREES_MENU_COMPTE;
  const [ouvert, setOuvert] = useState(false);
  const idMenu = useId();
  const racine = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // Fermeture au clic extérieur.
  useEffect(() => {
    if (!ouvert) return;
    function clic(evenement: MouseEvent) {
      if (!racine.current?.contains(evenement.target as Node)) setOuvert(false);
    }
    document.addEventListener("mousedown", clic);
    return () => document.removeEventListener("mousedown", clic);
  }, [ouvert]);

  // À l'ouverture, le focus va sur la première entrée.
  useEffect(() => {
    if (ouvert) menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [ouvert]);

  function fermer() {
    setOuvert(false);
    bouton.current?.focus();
  }

  function auClavier(evenement: KeyboardEvent) {
    const entrees = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = entrees.indexOf(document.activeElement as HTMLElement);
    const cible = {
      ArrowDown: (index + 1) % entrees.length,
      ArrowUp: (index - 1 + entrees.length) % entrees.length,
      Home: 0,
      End: entrees.length - 1,
    }[evenement.key];
    if (evenement.key === "Escape") {
      evenement.preventDefault();
      fermer();
    } else if (evenement.key === "Tab") {
      setOuvert(false);
    } else if (cible !== undefined) {
      evenement.preventDefault();
      entrees[cible]?.focus();
    }
  }

  return (
    <div ref={racine} className="relative">
      <button
        ref={bouton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={ouvert}
        aria-controls={ouvert ? idMenu : undefined}
        onClick={() => setOuvert((valeur) => !valeur)}
        className={cx(
          "flex items-center gap-2.5 rounded-full p-1 text-corps font-medium text-encre hover:bg-surface sm:pr-3.5",
          ouvert && "bg-surface",
        )}
      >
        <Avatar nom={libelle === "Mon espace" ? utilisateur.nom : libelle} />
        {/* Sur petit écran, l'avatar seul : le libellé reste lu par les lecteurs d'écran. */}
        <span className="sr-only sm:not-sr-only sm:max-w-[220px] sm:truncate">{libelle}</span>
      </button>
      {ouvert && (
        <div
          ref={menu}
          id={idMenu}
          role="menu"
          aria-label="Mon compte"
          onKeyDown={auClavier}
          className="absolute top-[calc(100%+10px)] right-0 z-30 flex w-[280px] flex-col gap-0.5 rounded-xl border border-bordure bg-fond p-2 shadow-menu"
        >
          <div className="flex flex-col gap-0.5 px-3 py-2.5">
            <p className="text-corps font-medium text-encre">{utilisateur.nom}</p>
            <p className="truncate text-petit text-secondaire">{utilisateur.courriel}</p>
          </div>
          <div role="separator" className="h-px bg-bordure" />
          {entrees.map((entree) => (
            <Link key={entree.href} href={entree.href} role="menuitem" tabIndex={-1} className={classesEntree} onClick={() => setOuvert(false)}>
              {entree.libelle}
            </Link>
          ))}
          <div role="separator" className="h-px bg-bordure" />
          <button type="button" role="menuitem" tabIndex={-1} className={classesEntree} onClick={seDeconnecter}>
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
