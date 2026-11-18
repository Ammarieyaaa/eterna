import type { Metadata } from "next";

export const metadata: Metadata = { title: "Se connecter" };

// Écran provisoire : le formulaire de connexion est le ticket A1.
export default function Connexion() {
  return (
    <div className="mx-auto max-w-[480px] px-6 py-24">
      <h1 className="text-h1 font-semibold">Se connecter</h1>
      <p className="mt-3 text-corps text-secondaire">Le formulaire de connexion arrive avec le ticket A1.</p>
    </div>
  );
}
