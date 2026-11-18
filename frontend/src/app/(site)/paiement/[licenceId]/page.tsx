import { cookies } from "next/headers";
import { PagePaiementClient } from "./PagePaiementClient";

type Params = { licenceId: string };

export const metadata = { title: "Paiement — Eterna" };

/** B5 · Page de paiement pour une licence. Route : /paiement/[licenceId] */
export default async function PagePaiement({ params }: { params: Promise<Params> }) {
  const { licenceId } = await params;
  const bocal = await cookies();
  const connecte = bocal.has("session");
  return <PagePaiementClient licenceId={licenceId} connecte={connecte} />;
}
