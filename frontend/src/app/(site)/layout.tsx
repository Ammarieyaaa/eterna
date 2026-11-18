import { EnTeteSite } from "@/components/EnTeteSite";
import { PiedDePage } from "@/components/PiedDePage";
import { lireSession } from "@/lib/session";

/** Site créateur : en-tête en haut, contenu, pied de page. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const utilisateur = await lireSession();
  return (
    <div className="flex min-h-screen flex-col">
      <EnTeteSite utilisateur={utilisateur} />
      <main id="contenu" className="flex-1">
        {children}
      </main>
      <PiedDePage />
    </div>
  );
}
