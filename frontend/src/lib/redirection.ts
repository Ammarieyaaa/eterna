/**
 * Page interne vers laquelle revenir après la connexion (`?suite=`), sinon null.
 *
 * Pas de redirection ouverte : seul un chemin du site est accepté. Les navigateurs lisent
 * « \ » comme « / » et ignorent tabulations et retours à la ligne, donc « /\site.com » ou
 * « /<tab>/site.com » mèneraient ailleurs : ils sont refusés, comme « //site.com ».
 */
export function suiteInterne(suite: string | null | undefined): string | null {
  if (!suite || !suite.startsWith("/") || suite.startsWith("//")) return null;
  // Barre oblique inverse ou caractère de contrôle : refus.
  if (/[\\\u0000-\u001f\u007f]/.test(suite)) return null;
  try {
    const base = "https://eterna.invalid";
    const url = new URL(suite, base);
    if (url.origin !== base) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
