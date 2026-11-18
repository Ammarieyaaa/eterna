import { lireSession } from "@/lib/session";
import { PagePaiementClient } from "./PagePaiementClient";

type Params = { licenceId: string };

export const metadata = { title: "Paiement" };

/** B5 · Page de paiement pour une licence. Route : /paiement/[licenceId] */
export default async function PagePaiement({ params }: { params: Promise<Params> }) {
  const [{ licenceId }, utilisateur] = await Promise.all([params, lireSession()]);
  // Même lecture de la session que les autres pages (`GET /comptes/moi`) : le cookie
  // s'appelle `eterna_session`, et seule l'API sait s'il est encore valide.
  return <PagePaiementClient licenceId={licenceId} connecte={utilisateur !== null} />;
}
