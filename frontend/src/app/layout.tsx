import type { Metadata } from "next";
import { Archivo, Archivo_Narrow, Montserrat, Newsreader } from "next/font/google";
import "../styles/tokens.css";

// Interface
const archivo = Archivo({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--police-archivo",
  display: "swap",
});

// Lieu, année, durée et timecodes
const archivoNarrow = Archivo_Narrow({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--police-archivo-narrow",
  display: "swap",
});

// Paroles des personnes filmées
const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--police-newsreader",
  display: "swap",
});

// Mot « eterna » du logo uniquement (Montserrat SemiBold dans la maquette)
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--police-montserrat",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Eterna", template: "%s · Eterna" },
  description: "Retrouvez la scène exacte dans les archives filmées de la francophonie.",
};

export default function RacineLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${archivo.variable} ${archivoNarrow.variable} ${newsreader.variable} ${montserrat.variable}`}
    >
      <body className="min-h-screen bg-fond font-sans text-corps text-encre antialiased">{children}</body>
    </html>
  );
}
