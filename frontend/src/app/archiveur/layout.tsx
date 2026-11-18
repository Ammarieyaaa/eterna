import { EnTeteArchiveur } from "@/components/EnTeteArchiveur";
import { NavigationArchiveur } from "@/components/NavigationArchiveur";
import { PiedDePage } from "@/components/PiedDePage";
import { exigerRole } from "@/lib/session";

/** Espace archiveur (maquette C1) : menu de gauche fixe, contenu, pied de page. Réservé au rôle archiveur. */
export default async function ArchiveurLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerRole("archiveur", "/archiveur");
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <EnTeteArchiveur utilisateur={utilisateur} className="sticky top-0 z-20 lg:hidden" />
      <NavigationArchiveur
        utilisateur={utilisateur}
        className="lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto"
      />
      <div className="flex min-w-0 flex-col">
        <main id="contenu" className="flex-1 px-6 py-10 lg:px-12">
          {children}
        </main>
        <PiedDePage />
      </div>
    </div>
  );
}
