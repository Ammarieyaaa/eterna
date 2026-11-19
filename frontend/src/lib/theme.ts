/** Clé du mode choisi (« clair » ou « sombre ») dans le navigateur. */
export const CLE_THEME = "eterna-theme";

/**
 * Posé dans <head> (app/layout.tsx) : applique le mode retenu avant le premier affichage,
 * pour qu'une personne en mode sombre ne voie jamais un éclair de page claire.
 * Mode clair par défaut.
 */
export const SCRIPT_THEME = `try{if(localStorage.getItem("${CLE_THEME}")==="sombre")document.documentElement.dataset.theme="sombre"}catch(e){}`;
