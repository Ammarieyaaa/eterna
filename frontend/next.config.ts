import type { NextConfig } from "next";

// Adresse de l'API vue depuis le serveur Next (dans Docker : http://api:8000).
const API_URL_INTERNE = process.env.API_URL_INTERNE ?? "http://localhost:8000";

const config: NextConfig = {
  reactStrictMode: true,
  // Image Docker légère : seul le serveur et ses dépendances sont copiés (CI-03).
  output: "standalone",
  // Le navigateur appelle toujours /api/… sur la même origine : le cookie de session
  // reste « SameSite=Lax » et aucun CORS n'est nécessaire.
  async rewrites() {
    return [{ source: "/api/:chemin*", destination: `${API_URL_INTERNE}/:chemin*` }];
  },
};

export default config;
