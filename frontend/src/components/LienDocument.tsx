"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/lib/classes";
import { CorpsDocument, DateMiseAJour, HREF_DOCUMENTS, type NomDocument } from "./DocumentLegal";

type Props = {
  document: NomDocument;
  /** Onglet des conditions à ouvrir (« createurs », « archiveurs »). */
  onglet?: string;
  className?: string;
  children: React.ReactNode;
};

/**
 * Lien vers un document légal qui s'ouvre dans une fenêtre par-dessus la page : on lit,
 * on ferme, on reste où on était (formulaire d'inscription, paiement, dépôt…).
 * Le lien garde sa vraie adresse : Ctrl+clic ou un nouvel onglet ouvrent la page complète.
 * La fenêtre est rendue dans <body> : un clic dedans ne coche pas la case d'un <label> parent.
 */
export function LienDocument({ document: nom, onglet, className, children }: Props) {
  const [ouvert, setOuvert] = useState(false);
  const href = nom === "conditions" && onglet ? `${HREF_DOCUMENTS[nom]}?onglet=${onglet}` : HREF_DOCUMENTS[nom];

  function ouvrir(e: MouseEvent<HTMLAnchorElement>) {
    // Nouvel onglet demandé : on laisse le navigateur faire.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setOuvert(true);
  }

  return (
    <>
      <a href={href} className={className} onClick={ouvrir}>
        {children}
      </a>
      {ouvert && <FenetreDocument document={nom} onglet={onglet} fermer={() => setOuvert(false)} />}
    </>
  );
}

function FenetreDocument({ document: nom, onglet, fermer }: { document: NomDocument; onglet?: string; fermer: () => void }) {
  const t = useTranslations("documents_legaux");
  const fenetre = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  useEffect(() => {
    const d = fenetre.current;
    if (!d) return;
    // showModal : focus piégé dans la fenêtre, Échap ferme, le reste de la page est inerte.
    if (typeof d.showModal === "function") d.showModal();
    else d.setAttribute("open", "");
    const racine = window.document.documentElement;
    const avant = racine.style.overflow;
    racine.style.overflow = "hidden";
    return () => {
      racine.style.overflow = avant;
    };
  }, []);

  return createPortal(
    <dialog
      ref={fenetre}
      aria-labelledby={idTitre}
      onClose={fermer}
      // Clic sur le voile autour de la fenêtre : on ferme.
      onClick={(e) => e.target === e.currentTarget && fermer()}
      className={cx(
        "fixed inset-0 m-auto flex max-h-[min(86vh,900px)] w-[min(760px,calc(100%-32px))] flex-col overflow-hidden",
        "rounded-2xl border border-bordure bg-fond p-0 text-encre shadow-menu backdrop:bg-ecran/70 backdrop:backdrop-blur-sm",
      )}
    >
      <header className="flex items-start justify-between gap-6 border-b border-bordure bg-surface px-6 py-5 sm:px-8">
        <div>
          <h2 id={idTitre} className="text-h2 font-semibold">
            {t(`titres.${nom}`)}
          </h2>
          <div className="mt-1">
            <DateMiseAJour />
          </div>
        </div>
        <button
          type="button"
          onClick={fermer}
          aria-label={t("fermer")}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-secondaire hover:bg-sureleve hover:text-encre"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 sm:px-8">
        <CorpsDocument document={nom} onglet={onglet} />
      </div>
      <footer className="flex justify-end border-t border-bordure px-6 py-4 sm:px-8">
        <button
          type="button"
          onClick={fermer}
          className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-corps font-medium text-sur-accent transition-transform hover:-translate-y-px active:translate-y-px"
        >
          {t("j_ai_lu")}
        </button>
      </footer>
    </dialog>,
    window.document.body,
  );
}
