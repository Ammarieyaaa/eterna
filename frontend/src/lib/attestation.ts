/** Archive publiée (C11) : forme de `GET /api/archives/{id}/attestation` et textes d'affichage. */

import { useTranslations } from "next-intl";
import { useFormats } from "./formats";

export type AccordManquant = { description: string | null; statut: string };

export type SequenceBloquee = {
  id: string;
  numero: number;
  titre: string | null;
  motif: string | null;
  accords_manquants: AccordManquant[];
};

export type Attestation = {
  attestation_id: string;
  archive: { id: string; titre: string };
  nom_complet: string;
  signe_le: string;
  empreinte_sha256: string;
  /** Faux si le récapitulatif signé ne correspond plus à l'empreinte (règle 12). */
  intacte: boolean;
  sequences_publiees: number;
  sequences_bloquees: SequenceBloquee[];
};

/** Tunis est à UTC+1 toute l'année : l'heure affichée est celle de l'archiveur. */
const FUSEAU = "Africa/Tunis";

/** Motif renvoyé par l'API quand l'accord d'une personne filmée manque. */
const MOTIF_ACCORD = "accord manquant";

/** Textes de l'archive publiée (C11) dans la langue active (espace « attestation »). */
export function useTextesAttestation() {
  const t = useTranslations("attestation");
  const f = useFormats();

  /** Motif de l'API traduit s'il est connu, sinon tel quel. */
  function motif(valeur: string | null): string {
    if (valeur === MOTIF_ACCORD) return t("motifs.accord_manquant");
    return valeur ?? t("motifs.bloquee");
  }

  return {
    /** « 18 novembre 2026 à 14 h 32 » (les dates sont stockées en UTC, affichées à l'heure de Tunis). */
    dateSignature(iso: string): string {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return iso;
      const parties = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: FUSEAU }).formatToParts(date);
      const valeur = (type: string) => parties.find((p) => p.type === type)?.value ?? "00";
      return t("date_signature", {
        jour: f.date(date, { day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU }),
        heures: valeur("hour"),
        minutes: valeur("minute"),
      });
    },

    titreSequences: (nombre: number) => t("sequences_publiees", { nombre }),

    /** Phrase du bandeau : pourquoi des séquences restent bloquées. */
    phraseBloquees(bloquees: SequenceBloquee[]): string {
      const nombre = bloquees.length;
      if (!bloquees.every((b) => b.motif === MOTIF_ACCORD)) return t("bloquees", { nombre });
      const personnes = new Set(
        bloquees.flatMap((b) => b.accords_manquants.map((a) => a.description?.trim()).filter((d): d is string => !!d)),
      );
      if (personnes.size === 1) return t("bloquees_accord_de", { nombre, personne: [...personnes][0]! });
      return t("bloquees_accords", { nombre });
    },

    /** Détail d'une séquence bloquée, pour la liste sous le bandeau. */
    detailBloquee(b: SequenceBloquee): string {
      const nom = b.titre ? t("sequence_titre", { numero: b.numero, titre: b.titre }) : t("sequence", { numero: b.numero });
      const personnes = b.accords_manquants.map((a) => a.description?.trim() || t("personne_non_nommee"));
      return personnes.length
        ? t("detail_avec_personnes", { nom, motif: motif(b.motif), personnes: f.liste(personnes) })
        : t("detail", { nom, motif: motif(b.motif) });
    },
  };
}

/** « Voir sur le site » : B2, filtré sur cette archive (la recherche classe par proximité avec le titre). */
export function urlVoirSurLeSite(archive: { id: string; titre: string }): string {
  const params = new URLSearchParams({ q: archive.titre, archive: archive.id });
  return `/recherche?${params.toString()}`;
}
