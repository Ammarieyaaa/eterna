"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import type { NomDocument } from "./DocumentLegal";
import { LienDocument } from "./LienDocument";
import { Logo } from "./Logo";
import { SelecteurLangue } from "./SelecteurLangue";

type Lien = { cle: "conditions" | "confidentialite" | "verifier_document" | "credits" | "nous_ecrire"; href: string; document?: NomDocument };

const STRUCTURE: Lien[] = [
  { cle: "conditions", href: "/conditions", document: "conditions" },
  { cle: "confidentialite", href: "/confidentialite", document: "confidentialite" },
  { cle: "verifier_document", href: "/verifier" },
  { cle: "credits", href: "/credits" },
  { cle: "nous_ecrire", href: "/contact" },
];

/** Les documents légaux s'ouvrent dans une fenêtre ; les autres liens mènent à leur page. */
function LienInformation({ lien, libelle, className }: { lien: Lien; libelle: string; className: string }) {
  if (lien.document) {
    return (
      <LienDocument document={lien.document} className={className}>
        {libelle}
      </LienDocument>
    );
  }
  return (
    <Link href={lien.href} className={className}>
      {libelle}
    </Link>
  );
}

/**
 * Les mêmes liens, en bas du menu de gauche des espaces archiveur et admin (grand écran) :
 * le pied de page y répétait le logo du menu et flottait sous le contenu.
 */
export function LiensInformation({ className }: { className?: string }) {
  const t = useTranslations("pied_de_page");
  return (
    <ul aria-label={t("informations")} className={className}>
      {STRUCTURE.map((lien) => (
        <li key={lien.href}>
          <LienInformation
            lien={lien}
            libelle={t(lien.cle)}
            className="rounded-sm text-petit text-secondaire hover:text-encre hover:underline"
          />
        </li>
      ))}
      <li className="pt-2 text-petit text-secondaire">{t("droits_reserves")}</li>
    </ul>
  );
}

/**
 * Pied de page identique sur les trois espaces : le symbole (sans le mot « eterna »), les pages
 * d'information à côté, puis « © 2026 Eterna » à droite. Sur mobile, tout s'empile dans cet ordre.
 */
export function PiedDePage() {
  const t = useTranslations("pied_de_page");
  return (
    <footer className="border-t border-bordure bg-fond">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-6 py-8 sm:flex-row sm:items-center sm:gap-10 lg:px-16">
        <Logo href="/" symboleSeul className="self-start sm:self-auto" />
        <ul aria-label={t("informations")} className="flex flex-wrap gap-x-7 gap-y-2 text-petit text-secondaire">
          {STRUCTURE.map((lien) => (
            <li key={lien.href}>
              <LienInformation
                lien={lien}
                libelle={t(lien.cle)}
                className="rounded-sm hover:text-encre hover:underline"
              />
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-4 sm:ms-auto">
          <SelecteurLangue />
          <p className="text-petit text-secondaire">{t("droits_reserves")}</p>
        </div>
      </div>
    </footer>
  );
}
