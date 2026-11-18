import Link from "next/link";
import { Logo } from "./Logo";

const LIENS = [
  { libelle: "Conditions d'utilisation", href: "/conditions" },
  { libelle: "Confidentialité", href: "/conditions?onglet=confidentialite" },
  { libelle: "Nous écrire", href: "/contact" },
];

/** Pied de page identique sur les trois espaces (maquettes) : logo, © 2026 Eterna, pages d'information. */
export function PiedDePage() {
  return (
    <footer className="border-t border-bordure bg-fond">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-6 py-8 sm:flex-row sm:items-center sm:gap-8 lg:px-16">
        <div className="flex items-center gap-7">
          <Logo />
          <p className="text-petit text-secondaire">© 2026 Eterna</p>
        </div>
        <ul aria-label="Informations" className="flex flex-wrap gap-x-7 gap-y-2 text-petit text-secondaire sm:ml-auto">
          {LIENS.map((lien) => (
            <li key={lien.href}>
              <Link href={lien.href} className="rounded-sm hover:text-encre hover:underline">
                {lien.libelle}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
