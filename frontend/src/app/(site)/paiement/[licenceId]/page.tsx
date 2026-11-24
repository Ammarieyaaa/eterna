import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { lireSession } from "@/lib/session";
import { PagePaiementClient } from "./PagePaiementClient";

type Params = { licenceId: string };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("paiement.titre") };
}

/** B5 · Page de paiement pour une licence. Route : /paiement/[licenceId] */
export default async function PagePaiement({ params }: { params: Promise<Params> }) {
  const [{ licenceId }, utilisateur] = await Promise.all([params, lireSession()]);
  // Même lecture de la session que les autres pages (`GET /comptes/moi`) : le cookie
  // s'appelle `eterna_session`, et seule l'API sait s'il est encore valide.
  return <PagePaiementClient licenceId={licenceId} connecte={utilisateur !== null} />;
}
