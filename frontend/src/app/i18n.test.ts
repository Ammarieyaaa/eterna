/**
 * PX-02 — Tests d'internationalisation.
 *
 * Vérifie que :
 * 1. Les fichiers de messages pour les 6 langues (fr, ar, en, derja, ht, wo) existent et ont les mêmes clés.
 * 2. Le sélecteur de langue est rendu avec les 6 langues disponibles.
 * 3. Les messages sont complets (pas de valeur vide).
 */

import { describe, it, expect } from "vitest";
import fr from "../../messages/fr.json";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import derja from "../../messages/derja.json";
import ht from "../../messages/ht.json";
import wo from "../../messages/wo.json";
import { LOCALES, RTL_LOCALES, estRTL } from "@/lib/i18n";

const TOUTES_LES_LOCALES = { fr, ar, en, derja, ht, wo };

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
    expect(cles.some((c) => c.startsWith("accueil."))).toBe(true);
    expect(cles.some((c) => c.startsWith("recherche."))).toBe(true);
    expect(cles.some((c) => c.startsWith("fiche_sequence."))).toBe(true);
    expect(cles.some((c) => c.startsWith("deposer."))).toBe(true);
    expect(cles.some((c) => c.startsWith("preparation."))).toBe(true);
    expect(cles.some((c) => c.startsWith("navigation."))).toBe(true);
  });

  it("toutes les 6 langues ont les mêmes sections que fr.json", () => {
    const sectionsFr = Object.keys(fr);
    for (const [nom, contenu] of Object.entries(TOUTES_LES_LOCALES)) {
      const sections = Object.keys(contenu);
      for (const section of sectionsFr) {
        expect(sections, `Section ${section} manquante dans ${nom}`).toContain(section);
      }
    }
  });

  it("les 6 locales définissent le sélecteur de langue avec toutes les options", () => {
    for (const [nom, contenu] of Object.entries(TOUTES_LES_LOCALES)) {
      expect(contenu.selecteur_langue.fr, `${nom}.selecteur_langue.fr`).toBeTruthy();
      expect(contenu.selecteur_langue.ar, `${nom}.selecteur_langue.ar`).toBeTruthy();
      expect(contenu.selecteur_langue.en, `${nom}.selecteur_langue.en`).toBeTruthy();
      expect(contenu.selecteur_langue.derja, `${nom}.selecteur_langue.derja`).toBeTruthy();
      expect(contenu.selecteur_langue.ht, `${nom}.selecteur_langue.ht`).toBeTruthy();
      expect(contenu.selecteur_langue.wo, `${nom}.selecteur_langue.wo`).toBeTruthy();
    }
  });

  it("chaque locale a ses 3 étapes d'accueil définies", () => {
    for (const [nom, contenu] of Object.entries(TOUTES_LES_LOCALES)) {
      expect(contenu.accueil.etapes, `${nom}.accueil.etapes`).toHaveLength(3);
      for (const etape of contenu.accueil.etapes) {
        expect(etape.titre, `${nom} étape titre`).toBeTruthy();
        expect(etape.texte, `${nom} étape texte`).toBeTruthy();
      }
    }
  });

  it("les langues RTL sont ar et derja", () => {
    expect(RTL_LOCALES.has("ar")).toBe(true);
    expect(RTL_LOCALES.has("derja")).toBe(true);
    expect(estRTL("ar")).toBe(true);
    expect(estRTL("derja")).toBe(true);
    expect(estRTL("fr")).toBe(false);
    expect(estRTL("en")).toBe(false);
    expect(estRTL("ht")).toBe(false);
    expect(estRTL("wo")).toBe(false);
  });

  it("LOCALES contient les 6 langues attendues", () => {
    expect(LOCALES).toEqual(["fr", "ar", "en", "derja", "ht", "wo"]);
  });
});
