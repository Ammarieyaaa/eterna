import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageMotDePasseOublieClient } from "./PageMotDePasseOublieClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("mot_de_passe_oublie.titre") };
}

/** A1 · « Mot de passe oublié ? » : demande d'un lien de réinitialisation. */
export default function MotDePasseOublie() {
  return <PageMotDePasseOublieClient />;
}
