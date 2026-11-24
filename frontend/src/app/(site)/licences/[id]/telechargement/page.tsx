import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { lireSession, urlConnexion } from "@/lib/session";
import { PageTelechargementClient } from "./PageTelechargementClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("telechargement.titre") };
}

/** B7 · Télécharger la vidéo (maquette docs/maquettes/B7.jpg). Réservé au créateur de la licence. */
export default async function Telechargement({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  if (!utilisateur) redirect(urlConnexion(`/licences/${id}/telechargement`));
  return <PageTelechargementClient licenceId={id} />;
}
