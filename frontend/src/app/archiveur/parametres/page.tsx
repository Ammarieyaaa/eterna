import type { Metadata } from "next";
import { PageParametresArchiveurClient } from "./PageParametresArchiveurClient";

export const metadata: Metadata = { title: "Paramètres · Espace archiveur" };

/** C13 · Paramètres de l'archiveur (maquette docs/maquettes/C13.jpg). Le rôle est vérifié par le layout. */
export default function ParametresArchiveur() {
  return <PageParametresArchiveurClient />;
}
