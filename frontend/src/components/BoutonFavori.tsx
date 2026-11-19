"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";

type Props = {
  sequenceId: string;
  titre: string;
  connecte: boolean;
  actif?: boolean;
  /** Page où revenir après la connexion (adresse complète, avec la requête). */
  retour: string;
  /** Avec un texte visible (fiche séquence), tout le bouton est cliquable, pas seulement l'icône. */
  avecTexte?: boolean;
  className?: string;
};

/** Favori : bascule pour un compte connecté ; sinon, mène à la connexion puis revient. */
export function BoutonFavori({ sequenceId, titre, connecte, actif = false, retour, avecTexte = false, className }: Props) {
  const [enFavori, setEnFavori] = useState(actif);
  const [envoi, setEnvoi] = useState(false);
  const classes = cx(
    avecTexte
      ? "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-bordure-forte px-6 text-corps text-encre hover:bg-surface"
      : "inline-flex size-9 items-center justify-center rounded-full text-encre hover:bg-surface",
    className,
  );
  const libelle = enFavori ? `Retirer « ${titre} » des favoris` : `Ajouter « ${titre} » aux favoris`;
  const texte = avecTexte ? (
    <span aria-hidden="true">{enFavori ? "Dans vos favoris" : "Ajouter aux favoris"}</span>
  ) : null;

  if (!connecte) {
    return (
      <Link href={`/connexion?suite=${encodeURIComponent(retour)}`} className={classes} aria-label={libelle}>
        <Bookmark aria-hidden="true" className="size-5" strokeWidth={1.75} />
        {texte}
      </Link>
    );
  }

  async function basculer() {
    setEnvoi(true);
    const avant = enFavori;
    setEnFavori(!avant);
    try {
      if (avant) await api.supprimer(`/favoris/${sequenceId}`);
      else await api.creer(`/favoris/${sequenceId}`);
    } catch {
      setEnFavori(avant);
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <button
      type="button"
      onClick={basculer}
      disabled={envoi}
      aria-pressed={enFavori}
      aria-label={libelle}
      className={classes}
    >
      <Bookmark
        aria-hidden="true"
        className={cx("size-5", enFavori && "fill-encre")}
        strokeWidth={1.75}
      />
      {texte}
    </button>
  );
}
