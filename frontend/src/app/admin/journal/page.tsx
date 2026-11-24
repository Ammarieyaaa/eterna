import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageJournalClient } from "./PageJournalClient";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("admin_journal.titre") };
}

/** D6 · Journal (maquette docs/maquettes/D6.jpg) : lecture seule, jamais modifié. */
export default function Journal() {
  return <PageJournalClient />;
}
