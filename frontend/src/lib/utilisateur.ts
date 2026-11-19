/** Rôles et compte connecté, partagés entre serveur et navigateur. */
export type Role = "createur" | "archiveur" | "admin";

export type Utilisateur = {
  id: string;
  nom: string;
  courriel: string;
  role: Role;
  /** Précision affichée sous le nom (« Archiveur », « Équipe Eterna, modération »…). */
  fonction?: string;
  /** Organisation de l'archiveur (« Fonds Mémoire du Sud »), affichée dans son en-tête. */
  organisation?: string | null;
  telephone?: string | null;
  /** Équipe Eterna : le code de sécurité reste à entrer pour cette session (A4). */
  code_requis?: boolean;
};

/** Initiales pour l'avatar : « Nadia Benali » → « NB », « Ines » → « I ». */
export function initiales(nom: string): string {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]!.toLocaleUpperCase("fr"))
    .join("");
}
