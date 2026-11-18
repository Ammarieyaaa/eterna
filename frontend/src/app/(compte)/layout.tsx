import { LienBouton } from "@/components/Bouton";
import { Logo } from "@/components/Logo";
import { PiedDePage } from "@/components/PiedDePage";

/** Connexion, inscription, conditions : barre simple (logo et un bouton), sans navigation. */
export default function CompteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-bordure bg-fond">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-6 lg:px-16">
          <Logo href="/" />
          <LienBouton href="/" variante="secondaire" taille="petit">
            Retour au site
          </LienBouton>
        </div>
      </header>
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <PiedDePage />
    </div>
  );
}
