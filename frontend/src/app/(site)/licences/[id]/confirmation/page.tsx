import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageConfirmationClient } from "./PageConfirmationClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("licence_obtenue.titre") };
}

/** B6 · Licence obtenue (maquette docs/maquettes/B6.jpg). Réservé au créateur connecté. */
export default async function Confirmation({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  if (!utilisateur) redirect(urlConnexion(`/licences/${id}/confirmation`));
  // L'API renvoie « email » ; le type de l'interface parle de « courriel ».
  const courriel = (utilisateur as { email?: string }).email ?? utilisateur.courriel;
  return <PageConfirmationClient licenceId={id} courriel={courriel} />;
}
