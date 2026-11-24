import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { lireSession } from "@/lib/session";
import { FicheSequenceClient } from "./FicheSequenceClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("sequence.titre") };
}

/** B3 · Fiche séquence. */
export default async function Sequence({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, utilisateur] = await Promise.all([params, lireSession()]);
  return <FicheSequenceClient id={id} connecte={utilisateur !== null} />;
}
