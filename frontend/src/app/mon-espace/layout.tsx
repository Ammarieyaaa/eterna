import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EnTeteCreateur } from "@/components/EnTeteCreateur";
import { NavigationCreateur } from "@/components/NavigationCreateur";
import { PiedDePage } from "@/components/PiedDePage";
import { lireSession, urlConnexion } from "@/lib/session";

/**
 * Espace créateur (B8), même mise en page que l'espace archiveur (C1) : menu de gauche sur
 * toute la hauteur, en-tête avec « Voir le site », contenu ; liens d'information en bas du
 * menu (pied de page sur mobile). Les fonctionnalités restent celles du créateur.
 */
export default async function EspaceCreateurLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await lireSession();
  if (!utilisateur) redirect(urlConnexion("/mon-espace"));
  return (
    <div className="flex min-h-screen flex-col lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <EnTeteCreateur utilisateur={utilisateur} className="sticky top-0 z-20" />
      {/* Le menu lit `?onglet=` : useSearchParams demande un Suspense. */}
      <Suspense fallback={<div className="bg-surface lg:col-start-1 lg:row-span-2 lg:row-start-1" />}>
        <NavigationCreateur />
      </Suspense>
      <main id="contenu" className="min-w-0 flex-1 px-6 py-10 lg:col-start-2 lg:row-start-2 lg:px-12">
        {children}
      </main>
      <div className="lg:hidden">
        <PiedDePage />
      </div>
    </div>
  );
}
