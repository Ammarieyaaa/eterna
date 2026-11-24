/** Espace de l'équipe Eterna (D1 à D6) : types de l'API et libellés lisibles du journal. */

export type LigneActivite = {
  horodatage: string;
  action: string;
  acteur: string;
  objet_type: string | null;
};

export type Resume = {
  licences_du_mois: number;
  ventes_du_mois_millimes: number;
  part_eterna_du_mois_millimes: number;
  en_attente: {
    education: number;
    retraits: number;
    signalements: number;
    messages?: number;
    archiveurs?: number;
  };
};

/** Données des graphiques de D1 (GET /admin/statistiques) : rien n'y est extrapolé. */
export type Statistiques = {
  jours: Array<{ date: string; licences: number; montant_millimes: number }>;
  usages: Partial<Record<"documentaire" | "reseaux" | "education", number>>;
  sequences: Partial<Record<"brouillon" | "publiee" | "bloquee", number>>;
  archives: Partial<Record<string, number>>;
  secondes_archives: number;
  langues: Array<{ code: string; archives: number }>;
};

export type Tableau = {
  periode: string;
  archiveurs_actifs: number;
  nouveaux_archiveurs_mois: number;
  sequences_publiees: number;
  licences_gratuites_mois: number;
  virements_a_verser: { archiveurs: number; montant_millimes: number };
  activite: LigneActivite[];
};

export type MessageContact = {
  id: string;
  nom: string;
  email: string;
  sujet: string;
  message: string;
  statut: "nouveau" | "traite";
  cree_le: string;
};

export type ArchiveurAdmin = {
  id: string;
  organisation: string | null;
  nom: string;
  email: string;
  cree_le: string;
  statut: "a_verifier" | "verifie" | "refuse";
  motif: string | null;
  verifie_le: string | null;
  verifie_par: string | null;
  document: string | null;
  archives: number;
};

export type Virement = {
  archiveur_id: string;
  archiveur: string;
  licences: number;
  montant_millimes: number;
  rib_fin: string | null;
  statut: "pret" | "compte_manquant" | "verse";
};

export type Finances = {
  periode: string;
  mode_demo: boolean;
  licences_payantes: { nombre: number; montant_millimes: number };
  part_archiveurs_millimes: number;
  part_eterna_millimes: number;
  remboursements: { nombre: number; montant_millimes: number };
  virements: Virement[];
  remboursements_lignes: Array<{
    licence: string;
    acheteur: string;
    sequence: string | null;
    montant_millimes: number;
    date: string;
    raison: string;
  }>;
};

export type LigneJournal = LigneActivite & {
  id: number;
  objet_id: string | null;
  details: Record<string, unknown>;
};

export const SUJETS_CONTACT: Record<string, string> = {
  question: "Question",
  archives: "Archives à déposer",
  droits: "Droits ou retrait",
  presse: "Presse, partenariat",
  autre: "Autre",
};

/** Ce que veut dire chaque action du journal, en une phrase. */
const ACTIONS: Record<string, string> = {
  "archive.depot": "Archive déposée",
  "archive.preparee": "Archive préparée par l'IA, prête à vérifier",
  "archive.relance": "Préparation relancée",
  "archive.signature": "Archive signée et publiée",
  "archive.retiree_par_archiveur": "Archive retirée par son archiveur",
  transcription: "Transcription faite par l'IA",
  decoupage: "Découpage en séquences par l'IA",
  sous_titres: "Sous-titres traduits par l'IA",
  indexation: "Séquences indexées pour la recherche",
  "prix.propose": "Prix proposés par l'IA",
  "licence.creee": "Licence demandée",
  "licence.payee": "Licence payée (paiement simulé)",
  "licence.telechargement": "Vidéo téléchargée avec une licence",
  "licence.education.demandee": "Demande de licence éducation envoyée",
  "education.acceptee": "Demande éducation acceptée",
  "education.refusee": "Demande éducation refusée",
  "retrait.demande": "Demande de retrait : séquence bloquée tout de suite",
  "retrait.retiree": "Séquence retirée après une demande de retrait",
  "retrait.retablie": "Séquence rétablie : un accord a été trouvé",
  "retrait.motif": "Motif de la décision de retrait",
  "signalement.cree": "Signalement reçu",
  "signalement.traite": "Signalement traité",
  "signalement.rejete": "Signalement rejeté",
  "archiveur.verifie": "Compte archiveur vérifié",
  "archiveur.refuse": "Compte archiveur refusé",
  "archiveur.document_envoye": "Document de vérification envoyé",
  "archiveur.virements_modifies": "Compte bancaire ou fréquence modifiés",
  "virements.lances": "Virements lancés (simulés)",
  "contact.traite": "Message « Nous écrire » traité",
  "connexion.equipe": "Connexion de l'équipe (mot de passe)",
  "connexion.equipe.code_valide": "Code de sécurité validé : session de l'équipe ouverte",
  "connexion.equipe.code_bloque": "Code de sécurité bloqué après trop d'essais",
  titres_proposes: "Titres et descriptions proposés par l'IA (modèle local)",
  "compte.inscription": "Compte créé",
  "compte.deconnexion": "Déconnexion",
  "compte.export": "Export de ses données",
  "compte.supprime": "Compte supprimé",
  "compte.mot_de_passe_change": "Mot de passe changé",
  "compte.mot_de_passe_reinitialise": "Mot de passe réinitialisé",
  "compte.reinitialisation_demandee": "Lien « mot de passe oublié » demandé",
  "compte.sessions_fermees": "Autres appareils déconnectés",
};

export function libelleAction(action: string): string {
  return ACTIONS[action] ?? action;
}

export const CATEGORIES_JOURNAL = [
  { valeur: "", libelle: "Tout" },
  { valeur: "signatures", libelle: "Signatures" },
  { valeur: "licences", libelle: "Licences" },
  { valeur: "decisions", libelle: "Décisions de l'équipe" },
  { valeur: "connexions", libelle: "Connexions" },
] as const;

/** « 18 nov., 14 h 32 ». */
export function dateHeure(iso: string): string {
  const d = new Date(iso);
  const jour = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(d);
  const heure = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(d).replace(":", " h ");
  return `${jour}, ${heure}`;
}

/** « 2026-11 » → « novembre 2026 ». */
export function moisLong(periode: string): string {
  const [annee, mois] = periode.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" }).format(new Date(annee!, mois! - 1, 1));
}

/** Mois suivant la période, pour « Virements du 1er décembre ». */
export function premierDuMoisSuivant(periode: string): string {
  const [annee, mois] = periode.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" })
    .format(new Date(annee!, mois!, 1))
    .replace(/^1 /, "1er ");
}
