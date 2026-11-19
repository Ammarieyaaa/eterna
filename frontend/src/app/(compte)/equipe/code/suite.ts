/** Après le code, seule une page de l'espace admin est acceptée (pas de redirection ouverte). */
export function suiteAdmin(suite: string | null | undefined): string {
  return suite && /^\/admin(\/|\?|$)/.test(suite) ? suite : "/admin";
}
