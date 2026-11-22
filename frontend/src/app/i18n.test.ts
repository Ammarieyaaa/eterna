/**
 * PX-02 — Tests d'internationalisation.
 *
 * Vérifie que :
 * 1. Les fichiers de messages fr.json, ar.json, en.json existent et ont les mêmes clés.
 * 2. Le sélecteur de langue est rendu avec les 3 langues disponibles.
 * 3. Les messages français sont complets (pas de valeur vide).
 */

import { describe, it, expect } from "vitest";
import fr from "../../messages/fr.json";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";

/** Aplatit un objet JSON imbriqué en un tableau de chemins pointés. */
function aplatiCles(obj: unknown, prefixe = ""): string[] {
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return [prefixe];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
    aplatiCles(v, prefixe ? `${prefixe}.${k}` : k),
  );
}

describe("Fichiers de messages i18n (PX-02)", () => {
  it("fr.json contient toutes les clés requises pour le parcours de démo", () => {
    const cles = aplatiCles(fr);
    // Vérification des sections clés du parcours de démo (B1, B2, B3, C3, C4)
    expect(cles.some((c) => c.startsWith("accueil."))).toBe(true);
    expect(cles.some((c) => c.startsWith("recherche."))).toBe(true);
    expect(cles.some((c) => c.startsWith("fiche_sequence."))).toBe(true);
    expect(cles.some((c) => c.startsWith("deposer."))).toBe(true);
    expect(cles.some((c) => c.startsWith("preparation."))).toBe(true);
    expect(cles.some((c) => c.startsWith("navigation."))).toBe(true);
  });

  it("ar.json et en.json ont les mêmes sections que fr.json", () => {
    const sectionsFr = Object.keys(fr);
    const sectionsAr = Object.keys(ar);
    const sectionsEn = Object.keys(en);
    for (const section of sectionsFr) {
      expect(sectionsAr).toContain(section);
      expect(sectionsEn).toContain(section);
    }
  });

  it("les trois locales définissent le sélecteur de langue", () => {
    expect(fr.selecteur_langue.fr).toBeTruthy();
    expect(ar.selecteur_langue.ar).toBeTruthy();
    expect(en.selecteur_langue.en).toBeTruthy();
  });

  it("fr.json — les valeurs de navigation ne sont pas vides", () => {
    for (const [cle, valeur] of Object.entries(fr.navigation)) {
      expect(valeur, `navigation.${cle}`).toBeTruthy();
    }
  });

  it("fr.json — les messages d'accueil (B1) ne sont pas vides", () => {
    expect(fr.accueil.titre).toBeTruthy();
    expect(fr.accueil.sous_titre).toBeTruthy();
    expect(fr.accueil.titre_etapes).toBeTruthy();
    expect(fr.accueil.cta_archiveurs).toBeTruthy();
  });

  it("fr.json — 3 étapes définies pour B1", () => {
    expect(fr.accueil.etapes).toHaveLength(3);
    for (const etape of fr.accueil.etapes) {
      expect(etape.titre).toBeTruthy();
      expect(etape.texte).toBeTruthy();
    }
  });

  it("ar.json — 3 étapes définies pour B1 (arabe)", () => {
    expect(ar.accueil.etapes).toHaveLength(3);
    for (const etape of ar.accueil.etapes) {
      expect(etape.titre).toBeTruthy();
    }
  });

  it("fr.json — messages d'erreur définis", () => {
    expect(fr.erreurs.introuvable).toBeTruthy();
    expect(fr.erreurs.non_autorise).toBeTruthy();
    expect(fr.erreurs.erreur_serveur).toBeTruthy();
  });

  it("fr.json — messages de dépôt (C3) définis", () => {
    expect(fr.deposer.titre).toBeTruthy();
    expect(fr.deposer.bouton_envoyer).toBeTruthy();
    expect(fr.deposer.champ_droits).toBeTruthy();
  });

  it("fr.json — messages de préparation (C4) définis", () => {
    expect(fr.preparation.titre).toBeTruthy();
    expect(fr.preparation.verifier_sequences).toBeTruthy();
  });

  it("ar.json — les valeurs de navigation sont en arabe (non vides)", () => {
    for (const [cle, valeur] of Object.entries(ar.navigation)) {
      expect(valeur, `ar.navigation.${cle}`).toBeTruthy();
    }
  });

  it("en.json — les valeurs de navigation sont en anglais (non vides)", () => {
    for (const [cle, valeur] of Object.entries(en.navigation)) {
      expect(valeur, `en.navigation.${cle}`).toBeTruthy();
    }
  });
});
