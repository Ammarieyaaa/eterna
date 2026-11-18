import type { Metadata } from "next";
import { PageDeposerClient } from "./PageDeposerClient";

export const metadata: Metadata = { title: "Déposer une archive" };

/** C3 · Déposer une archive (maquette docs/maquettes/C3.jpg). Réservé au rôle archiveur (layout). */
export default function Deposer() {
  return <PageDeposerClient />;
}
