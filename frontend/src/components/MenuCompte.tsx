"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/classes";
import type { Utilisateur } from "@/lib/utilisateur";
import { CompteOval } from "./CompteOval";
import { seDeconnecter } from "./deconnexion";

type EntreeMenu = { libelleKey: string; href: string };

/** Créateur : chaque entrée ouvre l'onglet correspondant de « Mon espace ». */
export const ENTREES_MENU_COMPTE_KEYS: EntreeMenu[] = [
  { libelleKey: "mes_licences", href: "/mon-espace?onglet=licences" },
  { libelleKey: "mes_demandes", href: "/mon-espace?onglet=demandes" },
  { libelleKey: "mes_factures", href: "/mon-espace?onglet=factures" },
  { libelleKey: "mes_favoris", href: "/mon-espace?onglet=favoris" },
  { libelleKey: "parametres_compte", href: "/compte/parametres" },
];

/** Entrées du menu selon le rôle : chacun retrouve son espace depuis n'importe quelle page. */
export const ENTREES_PAR_ROLE_KEYS: Record<Utilisateur["role"], EntreeMenu[]> = {
  createur: ENTREES_MENU_COMPTE_KEYS,
  archiveur: [
    { libelleKey: "espace_archiveur", href: "/archiveur" },
    { libelleKey: "mes_archives", href: "/archiveur/archives" },
    { libelleKey: "revenus", href: "/archiveur/revenus" },
    { libelleKey: "parametres", href: "/archiveur/parametres" },
  ],
  admin: [
    { libelleKey: "espace_equipe", href: "/admin" },
    { libelleKey: "journal", href: "/admin/journal" },
  ],
};

// Compatibilité avec les tests existants qui référencent ENTREES_MENU_COMPTE
export const ENTREES_MENU_COMPTE = [
  { libelle: "Mes licences", href: "/mon-espace?onglet=licences" },
  { libelle: "Mes demandes", href: "/mon-espace?onglet=demandes" },
  { libelle: "Mes factures", href: "/mon-espace?onglet=factures" },
  { libelle: "Mes favoris", href: "/mon-espace?onglet=favoris" },
  { libelle: "Paramètres du compte", href: "/compte/parametres" },
] as const;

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
export function MenuCompte({ utilisateur, libelle }: Props) {
  const t = useTranslations("menu_compte");
  const libelleEffectif = libelle ?? t("mon_espace");
  const entrees = ENTREES_PAR_ROLE_KEYS[utilisateur.role] ?? ENTREES_MENU_COMPTE_KEYS;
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
    const entreesDom = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const index = entreesDom.indexOf(document.activeElement as HTMLElement);
    const cible = {
      ArrowDown: (index + 1) % entreesDom.length,
      ArrowUp: (index - 1 + entreesDom.length) % entreesDom.length,
      Home: 0,
      End: entreesDom.length - 1,
    }[evenement.key];
    if (evenement.key === "Escape") {
      evenement.preventDefault();
      fermer();
    } else if (evenement.key === "Tab") {
      setOuvert(false);
    } else if (cible !== undefined) {
      evenement.preventDefault();
      entreesDom[cible]?.focus();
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
        // Contour permanent autour de l'icône et du nom : on voit tout de suite que c'est un bouton.
        className={cx(
          "flex items-center gap-2.5 rounded-full border border-bordure-forte bg-surface p-1 text-corps font-medium text-encre transition-colors hover:bg-sureleve sm:pr-3.5",
          ouvert && "bg-sureleve",
        )}
      >
        <CompteOval />
        {/* Sur petit écran, l'avatar seul : le libellé reste lu par les lecteurs d'écran. */}
        <span className="sr-only sm:not-sr-only sm:max-w-[220px] sm:truncate">{libelleEffectif}</span>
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
              {t(entree.libelleKey as keyof typeof t)}
            </Link>
          ))}
          <div role="separator" className="h-px bg-bordure" />
          <button type="button" role="menuitem" tabIndex={-1} className={classesEntree} onClick={seDeconnecter}>
            {t("se_deconnecter")}
          </button>
        </div>
      )}
    </div>
  );
}
