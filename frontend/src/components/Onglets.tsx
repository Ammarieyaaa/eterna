"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { cx } from "@/lib/classes";

export type Onglet = { id: string; libelle: string; contenu: React.ReactNode };

type Props = {
  onglets: Onglet[];
  /** Onglet ouvert au départ (premier par défaut). */
  initial?: string;
  /** Nom accessible de la liste d'onglets. */
  libelle: string;
  /** Appelé à chaque changement d'onglet avec l'id du nouvel onglet actif. */
  onChangement?: (id: string) => void;
  className?: string;
};

/**
 * Onglets accessibles (motif WAI-ARIA) : flèches gauche/droite, Début et Fin. En arabe (de
 * droite à gauche), la flèche droite mène à l'onglet précédent, comme le veut le motif.
 */
export function Onglets({ onglets, initial, libelle, onChangement, className }: Props) {
  const prefixe = useId();
  const [actif, setActif] = useState(initial ?? onglets[0]?.id);
  const boutons = useRef<Array<HTMLButtonElement | null>>([]);

  function changerOnglet(id: string) {
    setActif(id);
    onChangement?.(id);
  }

  function auClavier(evenement: KeyboardEvent, index: number) {
    const dernier = onglets.length - 1;
    const suivant = index === dernier ? 0 : index + 1;
    const precedent = index === 0 ? dernier : index - 1;
    const rtl = getComputedStyle(evenement.currentTarget).direction === "rtl";
    const cible = {
      ArrowRight: rtl ? precedent : suivant,
      ArrowLeft: rtl ? suivant : precedent,
      Home: 0,
      End: dernier,
    }[evenement.key];
    if (cible === undefined) return;
    evenement.preventDefault();
    changerOnglet(onglets[cible]!.id);
    boutons.current[cible]?.focus();
  }

  return (
    <div className={className}>
      <div role="tablist" aria-label={libelle} className="flex gap-6 border-b border-bordure max-lg:overflow-x-auto max-lg:overflow-y-hidden">
        {onglets.map((onglet, index) => {
          const selectionne = onglet.id === actif;
          return (
            <button
              key={onglet.id}
              ref={(element) => {
                boutons.current[index] = element;
              }}
              id={`${prefixe}-onglet-${onglet.id}`}
              role="tab"
              type="button"
              aria-selected={selectionne}
              aria-controls={`${prefixe}-panneau-${onglet.id}`}
              tabIndex={selectionne ? 0 : -1}
              onClick={() => changerOnglet(onglet.id)}
              onKeyDown={(evenement) => auClavier(evenement, index)}
              className={cx(
                "-mb-px shrink-0 border-b-2 pt-1 pb-3 text-corps whitespace-nowrap transition-colors",
                selectionne
                  ? "border-encre font-medium text-encre"
                  : "border-transparent text-secondaire hover:text-encre",
              )}
            >
              {onglet.libelle}
            </button>
          );
        })}
      </div>
      {onglets.map((onglet) => (
        <div
          key={onglet.id}
          id={`${prefixe}-panneau-${onglet.id}`}
          role="tabpanel"
          aria-labelledby={`${prefixe}-onglet-${onglet.id}`}
          hidden={onglet.id !== actif}
          tabIndex={0}
          className="pt-6"
        >
          {onglet.contenu}
        </div>
      ))}
    </div>
  );
}
