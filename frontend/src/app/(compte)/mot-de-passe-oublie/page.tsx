import type { Metadata } from "next";
import { PageMotDePasseOublieClient } from "./PageMotDePasseOublieClient";

export const metadata: Metadata = { title: "Mot de passe oublié" };

/** A1 · « Mot de passe oublié ? » : demande d'un lien de réinitialisation. */
export default function MotDePasseOublie() {
  return <PageMotDePasseOublieClient />;
}
