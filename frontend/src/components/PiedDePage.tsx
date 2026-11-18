import Link from "next/link";
import { Logo } from "./Logo";

const LIENS = [
  { libelle: "Charte éthique", href: "/charte" },
  { libelle: "Consentement", href: "/consentement" },
  { libelle: "Mentions légales", href: "/mentions-legales" },
  { libelle: "Contact", href: "/contact" },
];

/** Pied de page identique sur les trois espaces. Pas de navigation : seulement les pages légales. */
export function PiedDePage() {
  return (
    <footer className="border-t border-bordure bg-fond">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-6 py-10 lg:flex-row lg:items-center lg:gap-10 lg:px-16">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-petit text-secondaire">Notre histoire, éternisée.</p>
        </div>
        <ul aria-label="Informations" className="flex flex-wrap gap-x-7 gap-y-2 text-petit text-secondaire lg:mx-auto">
          {LIENS.map((lien) => (
            <li key={lien.href}>
              <Link href={lien.href} className="rounded-sm hover:text-encre hover:underline">
                {lien.libelle}
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-petit text-secondaire">© 2026 Eterna · Hackathon IA Éthique 360, équipe TV5</p>
      </div>
    </footer>
  );
}
