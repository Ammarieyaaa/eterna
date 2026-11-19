import type { Metadata } from "next";
// Polices servies par l'application (paquets @fontsource) : aucun appel à Google
// au démarrage, la démo marche même avec un réseau lent ou coupé.
// Interface
import "@fontsource/archivo/latin-400.css";
import "@fontsource/archivo/latin-500.css";
import "@fontsource/archivo/latin-600.css";
// Lieu, année, durée et timecodes
import "@fontsource/archivo-narrow/latin-400.css";
import "@fontsource/archivo-narrow/latin-500.css";
// Paroles des personnes filmées
import "@fontsource/newsreader/latin-400.css";
// Mot « eterna » du logo uniquement (Montserrat SemiBold dans la maquette)
import "@fontsource/montserrat/latin-600.css";
import "../styles/tokens.css";

export const metadata: Metadata = {
  title: { default: "Eterna", template: "%s · Eterna" },
  description: "Retrouvez la scène exacte dans les archives filmées de la francophonie.",
};

export default function RacineLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-fond font-sans text-corps text-encre antialiased">
        {/* Premier élément au clavier : aller droit au contenu, sans parcourir l'en-tête. */}
        <a
          href="#contenu"
          className="sr-only z-50 rounded-lg bg-encre px-4 py-3 text-corps font-medium text-inverse focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Aller au contenu
        </a>
        {children}
      </body>
    </html>
  );
}
