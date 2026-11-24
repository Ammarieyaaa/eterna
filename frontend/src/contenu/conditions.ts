/**
 * Structure des documents légaux d'Eterna (conditions d'utilisation, confidentialité).
 * Leurs textes sont dans les traductions, espace « documents_legaux » : la version
 * française fait foi, l'arabe et l'anglais le disent sous la date de mise à jour.
 *
 * IMPORTANT : ces textes sont des exemples fournis pour le hackathon. Ils doivent être
 * relus et validés par un juriste avant tout lancement en production. Ils ne constituent
 * pas un avis juridique.
 *
 * Règle éthique 11 : la commission de 20 % pour Eterna et 80 % pour l'archiveur est
 * mentionnée explicitement dans l'onglet « Pour les archiveurs ».
 */

export type Article = {
  titre: string;
  corps: string;
};

/** Mise à jour affichée sous le titre (date ISO, formatée selon la langue). */
export const DERNIERE_MISE_A_JOUR = "2026-11-17";

/** Conditions d'utilisation : un onglet par profil. */
export const ONGLETS_CONDITIONS = ["createurs", "archiveurs"] as const;
export type OngletConditions = (typeof ONGLETS_CONDITIONS)[number];
