import type { Metadata } from "next";
import { lireSession } from "@/lib/session";
import { PageRecherche } from "./PageRecherche";

export const metadata: Metadata = { title: "Recherche" };

type Parametres = Record<string, string | string[] | undefined>;

/** B2 · Résultats de recherche. Les paramètres de l'URL sont lus ici, côté serveur. */
export default async function Recherche({ searchParams }: { searchParams: Promise<Parametres> }) {
  const [parametres, utilisateur] = await Promise.all([searchParams, lireSession()]);
  const recherche = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(parametres)) {
    const premiere = Array.isArray(valeur) ? valeur[0] : valeur;
    if (premiere) recherche.set(cle, premiere);
  }
  return <PageRecherche connecte={utilisateur !== null} recherche={recherche.toString()} />;
}
