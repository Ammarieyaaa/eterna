import { NextResponse, type NextRequest } from "next/server";

/** Transmet le chemin demandé aux layouts serveur, pour construire /connexion?suite=… */
export function middleware(requete: NextRequest) {
  const entetes = new Headers(requete.headers);
  entetes.set("x-eterna-chemin", requete.nextUrl.pathname + requete.nextUrl.search);
  return NextResponse.next({ request: { headers: entetes } });
}

export const config = {
  matcher: ["/archiveur/:chemin*", "/admin/:chemin*"],
};
