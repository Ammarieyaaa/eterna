import { EnTeteAdmin } from "@/components/EnTeteAdmin";
import { NavigationAdmin } from "@/components/NavigationAdmin";
import { PiedDePage } from "@/components/PiedDePage";
import { exigerRole } from "@/lib/session";

/** Espace admin (maquette D1) : menu de gauche fixe, contenu, pied de page. Réservé à l'équipe Eterna. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerRole("admin", "/admin");
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <EnTeteAdmin utilisateur={utilisateur} className="sticky top-0 z-20 lg:hidden" />
      <NavigationAdmin utilisateur={utilisateur} className="lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto" />
      <div className="flex min-w-0 flex-col">
        <main id="contenu" className="flex-1 px-6 py-10 lg:px-12">
          {children}
        </main>
        <PiedDePage />
      </div>
    </div>
  );
}
