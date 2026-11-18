"use client";

import { usePathname } from "next/navigation";
import { LienBouton } from "@/components/Bouton";

/** Bouton d'en-tête adapté à la page du dossier (compte). */
export function BoutonEnTeteCompte() {
  const chemin = usePathname();

  if (chemin === "/connexion") {
    return (
      <LienBouton href="/inscription" variante="secondaire" taille="petit">
        Créer un compte
      </LienBouton>
    );
  }

  if (chemin === "/inscription" || chemin.startsWith("/mot-de-passe")) {
    return (
      <LienBouton href="/connexion" variante="secondaire" taille="petit">
        Se connecter
      </LienBouton>
    );
  }

  return (
    <LienBouton href="/" variante="secondaire" taille="petit">
      Retour au site
    </LienBouton>
  );
}
