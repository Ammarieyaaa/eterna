import { EnTeteArchiveur } from "@/components/EnTeteArchiveur";
import { NavigationArchiveur } from "@/components/NavigationArchiveur";
import { PiedDePage } from "@/components/PiedDePage";
import { exigerRole, lireApiServeur } from "@/lib/session";

/**
 * Espace archiveur (maquette C1) : en-tête sur toute la largeur, menu de gauche (rubriques),
 * contenu, puis pied de page sur toute la largeur. Réservé au rôle archiveur.
 */
export default async function ArchiveurLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerRole("archiveur", "/archiveur");
  const resume = await lireApiServeur<{ archives_a_verifier?: number }>("/archiveur/resume");
  return (
    <div className="flex min-h-screen flex-col">
      <EnTeteArchiveur utilisateur={utilisateur} className="sticky top-0 z-20" />
      <div className="flex-1 lg:grid lg:grid-cols-[264px_1fr]">
        <NavigationArchiveur aVerifier={resume?.archives_a_verifier} />
        <main id="contenu" className="min-w-0 px-6 py-10 lg:px-12">
          {children}
        </main>
      </div>
      <PiedDePage />
    </div>
  );
}
