import type { Metadata } from "next";
import { PageJournalClient } from "./PageJournalClient";

export const metadata: Metadata = { title: "Journal · Équipe Eterna" };

/** D6 · Journal (maquette docs/maquettes/D6.jpg) : lecture seule, jamais modifié. */
export default function Journal() {
  return <PageJournalClient />;
}
