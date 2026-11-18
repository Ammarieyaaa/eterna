/** Archive publiée (C11) : forme de `GET /api/archives/{id}/attestation` et petites fonctions d'affichage. */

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

/** « 18 novembre 2026 à 14 h 32 » (les dates sont stockées en UTC). */
export function dateSignature(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: FUSEAU }).format(date);
  const parties = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: FUSEAU }).formatToParts(date);
  const valeur = (type: string) => parties.find((p) => p.type === type)?.value ?? "00";
  return `${jour} à ${valeur("hour")} h ${valeur("minute")}`;
}

export function titreSequences(nombre: number): string {
  if (nombre === 0) return "Aucune séquence publiée";
  return `${nombre} séquence${nombre > 1 ? "s" : ""} publiée${nombre > 1 ? "s" : ""}`;
}

const MOTIF_ACCORD = "accord manquant";

/** Phrase du bandeau : pourquoi des séquences restent bloquées. */
export function phraseBloquees(bloquees: SequenceBloquee[]): string {
  const n = bloquees.length;
  const verbe = n > 1 ? `${n} séquences restent bloquées` : "1 séquence reste bloquée";
  if (!bloquees.every((b) => b.motif === MOTIF_ACCORD)) {
    return n > 1 ? `${n} séquences sont bloquées.` : "1 séquence est bloquée.";
  }
  const personnes = new Set(
    bloquees.flatMap((b) => b.accords_manquants.map((a) => a.description?.trim()).filter((d): d is string => !!d)),
  );
  if (personnes.size === 1) {
    return `${verbe} tant que l'accord de « ${[...personnes][0]} » manque.`;
  }
  return `${verbe} tant que l'accord des personnes filmées manque.`;
}

/** Détail d'une séquence bloquée, pour la liste sous le bandeau. */
export function detailBloquee(b: SequenceBloquee): string {
  const nom = b.titre ? `Séquence ${b.numero} · ${b.titre}` : `Séquence ${b.numero}`;
  const personnes = b.accords_manquants.map((a) => a.description?.trim() || "personne non nommée");
  const motif = b.motif ?? "bloquée";
  return personnes.length ? `${nom} : ${motif} (${personnes.join(", ")})` : `${nom} : ${motif}`;
}

/** « Voir sur le site » : B2, filtré sur cette archive (la recherche classe par proximité avec le titre). */
export function urlVoirSurLeSite(archive: { id: string; titre: string }): string {
  const params = new URLSearchParams({ q: archive.titre, archive: archive.id });
  return `/recherche?${params.toString()}`;
}
