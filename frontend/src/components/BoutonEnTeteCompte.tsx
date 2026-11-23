"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LienBouton } from "@/components/Bouton";

/** Bouton d'en-tête adapté à la page du dossier (compte). */
export function BoutonEnTeteCompte() {
  const chemin = usePathname();
  const t = useTranslations("menu_compte");

  if (chemin === "/connexion") {
    return (
      <LienBouton href="/inscription" variante="secondaire" taille="petit">
        {t("creer_compte")}
      </LienBouton>
    );
  }

  // Code de sécurité de l'équipe (A4) : logo seul, comme la maquette.
  // Documents légaux : pas de « Retour au site », le logo suffit (et le site les ouvre en fenêtre).
  if (chemin === "/equipe/code" || chemin === "/conditions" || chemin === "/confidentialite") return null;

  if (chemin === "/inscription" || chemin.startsWith("/mot-de-passe")) {
    return (
      <LienBouton href="/connexion" variante="secondaire" taille="petit">
        {t("se_deconnecter")}
      </LienBouton>
    );
  }

  return (
    <LienBouton href="/" variante="secondaire" taille="petit">
      {t("retour_site")}
    </LienBouton>
  );
}
