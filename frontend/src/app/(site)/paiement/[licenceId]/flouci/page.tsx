import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { lireSession } from "@/lib/session";
import { PageRetourFlouciClient } from "./PageRetourFlouciClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("paiement_flouci.titre") };
}

/** Retour de la page de paiement Flouci : confirmation auprès de Flouci, puis licence. */
export default async function RetourFlouci({
  params,
  searchParams,
}: {
  params: Promise<{ licenceId: string }>;
  searchParams: Promise<{ issue?: string; payment_id?: string }>;
}) {
  const [{ licenceId }, { issue, payment_id }, utilisateur] = await Promise.all([
    params,
    searchParams,
    lireSession(),
  ]);
  return (
    <PageRetourFlouciClient
      licenceId={licenceId}
      issue={issue === "echec" ? "echec" : "succes"}
      paymentIdAdresse={payment_id ?? null}
      connecte={utilisateur !== null}
    />
  );
}
