import { BoutonEnTeteCompte } from "@/components/BoutonEnTeteCompte";
import { BoutonTheme } from "@/components/BoutonTheme";
import { Logo } from "@/components/Logo";
import { PiedDePage } from "@/components/PiedDePage";
import { SelecteurLangue } from "@/components/SelecteurLangue";

/** Connexion, inscription, conditions : barre simple (logo et un bouton), sans navigation. */
export default function CompteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-bordure bg-surface">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-3 px-6 lg:px-16">
          <Logo href="/" />
          <div className="flex-1" />
          <SelecteurLangue />
          <BoutonTheme />
          <BoutonEnTeteCompte />
        </div>
      </header>
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <PiedDePage />
    </div>
  );
}
