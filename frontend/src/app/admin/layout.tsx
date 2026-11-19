import { EnTeteAdmin } from "@/components/EnTeteAdmin";
import { NavigationAdmin } from "@/components/NavigationAdmin";
import { PiedDePage } from "@/components/PiedDePage";
import { exigerRole, lireApiServeur } from "@/lib/session";

type Resume = {
  en_attente?: { education?: number; retraits?: number; signalements?: number; archiveurs?: number; messages?: number };
};

/**
 * Espace admin (maquette D1) : menu de gauche sur toute la hauteur (logo, rubriques), barre fine en haut du contenu (rubriques et
 * décisions en attente), contenu ; liens d'information en bas du menu (pied de page sur mobile). Réservé à l'équipe Eterna.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerRole("admin", "/admin");
  const resume = await lireApiServeur<Resume>("/admin/resume");
  const attente = resume?.en_attente ?? {};
  return (
    <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <EnTeteAdmin utilisateur={utilisateur} className="sticky top-0 z-20" />
      <NavigationAdmin
        compteurs={{
          education: attente.education,
          archiveurs: attente.archiveurs,
          signalements: (attente.retraits ?? 0) + (attente.signalements ?? 0),
        }}
      />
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
