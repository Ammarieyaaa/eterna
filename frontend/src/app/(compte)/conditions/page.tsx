import type { Metadata } from "next";
import { PageConditionsClient } from "./PageConditionsClient";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

/** Page /conditions – textes de conditions d'utilisation avec 3 onglets. */
export default function PageConditions() {
  return <PageConditionsClient />;
}
