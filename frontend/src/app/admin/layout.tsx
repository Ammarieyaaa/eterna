import { EnTeteAdmin } from "@/components/EnTeteAdmin";
import { NavigationAdmin } from "@/components/NavigationAdmin";
import { PiedDePage } from "@/components/PiedDePage";
import { exigerRole, lireApiServeur } from "@/lib/session";

type Resume = {
  en_attente?: { education?: number; retraits?: number; signalements?: number; archiveurs?: number; messages?: number };
};

/**
 * Espace admin (maquette D1) : en-tête sur toute la largeur, menu de gauche (rubriques et
 * décisions en attente), contenu, puis pied de page. Réservé à l'équipe Eterna.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await exigerRole("admin", "/admin");
  const resume = await lireApiServeur<Resume>("/admin/resume");
  const attente = resume?.en_attente ?? {};
  return (
    <div className="flex min-h-screen flex-col">
      <EnTeteAdmin utilisateur={utilisateur} className="sticky top-0 z-20" />
      <div className="flex-1 lg:grid lg:grid-cols-[264px_1fr]">
        <NavigationAdmin
          compteurs={{
            education: attente.education,
            archiveurs: attente.archiveurs,
            signalements: (attente.retraits ?? 0) + (attente.signalements ?? 0),
          }}
        />
        <main id="contenu" className="min-w-0 px-6 py-10 lg:px-12">
          {children}
        </main>
      </div>
      <PiedDePage />
    </div>
  );
}
