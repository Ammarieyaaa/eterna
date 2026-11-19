import { EnTeteArchiveur } from "@/components/EnTeteArchiveur";
import { NavigationArchiveur } from "@/components/NavigationArchiveur";
import { PiedDePage } from "@/components/PiedDePage";
import { exigerRole, lireApiServeur } from "@/lib/session";

/**
 * Espace archiveur (maquette C1) : menu de gauche sur toute la hauteur (logo, rubriques), barre fine en haut du contenu (rubriques),
 * contenu ; liens d'information en bas du menu (pied de page sur mobile). Réservé au rôle archiveur.
 */
export default async function ArchiveurLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerRole("archiveur", "/archiveur");
  const resume = await lireApiServeur<{ archives_a_verifier?: number }>("/archiveur/resume");
  return (
    <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <EnTeteArchiveur utilisateur={utilisateur} className="sticky top-0 z-20" />
      <NavigationArchiveur aVerifier={resume?.archives_a_verifier} />
      <main id="contenu" className="min-w-0 flex-1 px-6 py-10 lg:col-start-2 lg:row-start-2 lg:px-12">
        {children}
      </main>
      {/* Grand écran : les liens du pied de page sont en bas du menu de gauche. */}
      <div className="lg:hidden">
        <PiedDePage />
      </div>
    </div>
  );
}
