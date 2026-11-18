"use client";

import { cx } from "@/lib/classes";
import { Bouton } from "./Bouton";

type Props =
  | { etat: "chargement"; message?: string; className?: string }
  | { etat: "vide"; message: string; action?: React.ReactNode; className?: string }
  | { etat: "erreur"; message?: string; reessayer: () => void; className?: string };

/** États communs à tous les écrans : chargement, vide et erreur (avec « Réessayer »). */
export function EtatEcran(props: Props) {
  const base = cx("flex flex-col items-center gap-4 rounded-xl px-6 py-12 text-center", props.className);
  if (props.etat === "chargement") {
    return (
      <div role="status" aria-live="polite" className={base}>
        <span aria-hidden="true" className="size-6 animate-spin rounded-full border-2 border-bordure-forte border-t-encre" />
        <p className="text-corps text-secondaire">{props.message ?? "Chargement…"}</p>
      </div>
    );
  }
  if (props.etat === "vide") {
    return (
      <div className={cx(base, "bg-surface")}>
        <p className="text-corps text-secondaire">{props.message}</p>
        {props.action}
      </div>
    );
  }
  return (
    <div role="alert" className={cx(base, "bg-surface")}>
      <p className="text-corps text-erreur">{props.message ?? "Une erreur est survenue."}</p>
      <Bouton variante="secondaire" taille="petit" onClick={props.reessayer}>
        Réessayer
      </Bouton>
    </div>
  );
}
