import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

// Adresse de l'API vue depuis le serveur Next (dans Docker : http://api:8000).
const API_URL_INTERNE = process.env.API_URL_INTERNE ?? "http://localhost:8000";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Caddy les pose sur la VM ; ici aussi, pour une interface exposée sans Caddy (tunnel).
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
        ],
      },
    ];
  },
  // Image Docker légère : seul le serveur et ses dépendances sont copiés (CI-03).
  output: "standalone",
  // Le proxy /api coupe par défaut après 30 s : un dépôt de vidéo (envoi, empreinte
  // SHA-256, écriture dans MinIO) dure plus longtemps et restait bloqué à 100 %.
  // (Sur la VM, Caddy envoie /api directement à l'API, sans passer par Next.)
  // Et comme src/middleware.ts existe, Next ne transmet que les 10 premiers Mo d'un
  // envoi : on relève la limite au-dessus des 4 Go annoncés au dépôt (C3).
  experimental: { proxyTimeout: 15 * 60 * 1000, middlewareClientMaxBodySize: "5gb" },
  // Le navigateur appelle toujours /api/… sur la même origine : le cookie de session
  // reste « SameSite=Lax » et aucun CORS n'est nécessaire.
  async rewrites() {
    return [{ source: "/api/:chemin*", destination: `${API_URL_INTERNE}/:chemin*` }];
  },
};

export default withNextIntl(config);
