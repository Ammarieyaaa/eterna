import Link from "next/link";
import type { NomDocument } from "./DocumentLegal";
import { LienDocument } from "./LienDocument";
import { Logo } from "./Logo";

const LIENS: Array<{ libelle: string; href: string; document?: NomDocument }> = [
  { libelle: "Conditions d'utilisation", href: "/conditions", document: "conditions" },
  { libelle: "Confidentialité", href: "/confidentialite", document: "confidentialite" },
  { libelle: "Vérifier un document", href: "/verifier" },
  { libelle: "Crédits", href: "/credits" },
  { libelle: "Nous écrire", href: "/contact" },
];

/** Les documents légaux s'ouvrent dans une fenêtre ; les autres liens mènent à leur page. */
function LienInformation({ lien, className }: { lien: (typeof LIENS)[number]; className: string }) {
  if (lien.document) {
    return (
      <LienDocument document={lien.document} className={className}>
        {lien.libelle}
      </LienDocument>
    );
  }
  return (
    <Link href={lien.href} className={className}>
      {lien.libelle}
    </Link>
  );
}

/**
 * Les mêmes liens, en bas du menu de gauche des espaces archiveur et admin (grand écran) :
 * le pied de page y répétait le logo du menu et flottait sous le contenu.
 */
export function LiensInformation({ className }: { className?: string }) {
  return (
    <ul aria-label="Informations" className={className}>
      {LIENS.map((lien) => (
        <li key={lien.href}>
          <LienInformation lien={lien} className="rounded-sm text-petit text-secondaire hover:text-encre hover:underline" />
        </li>
      ))}
      <li className="pt-2 text-petit text-secondaire">© 2026 Eterna</li>
    </ul>
  );
}

/**
 * Pied de page identique sur les trois espaces : le symbole (sans le mot « eterna »), les pages
 * d'information à côté, puis « © 2026 Eterna » à droite. Sur mobile, tout s'empile dans cet ordre.
 */
export function PiedDePage() {
  return (
    <footer className="border-t border-bordure bg-fond">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-6 py-8 sm:flex-row sm:items-center sm:gap-10 lg:px-16">
        <Logo href="/" symboleSeul className="self-start sm:self-auto" />
        <ul aria-label="Informations" className="flex flex-wrap gap-x-7 gap-y-2 text-petit text-secondaire">
          {LIENS.map((lien) => (
            <li key={lien.href}>
              <LienInformation lien={lien} className="rounded-sm hover:text-encre hover:underline" />
            </li>
          ))}
        </ul>
        <p className="text-petit text-secondaire sm:ml-auto">© 2026 Eterna</p>
      </div>
    </footer>
  );
}
