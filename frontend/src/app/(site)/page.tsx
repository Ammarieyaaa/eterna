import { ChampRecherche } from "@/components/ChampRecherche";

// Accueil provisoire : l'écran complet est le ticket B1.
export default function Accueil() {
  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-24 pb-28 lg:px-16">
      <h1 className="text-display font-semibold">Retrouvez la scène exacte.</h1>
      <p className="mt-5 max-w-[640px] text-corps-large text-secondaire">
        Des archives filmées de toute la francophonie. Décrivez ce que vous cherchez avec vos mots, regardez, puis
        obtenez la licence.
      </p>
      <ChampRecherche className="mt-8 max-w-[760px]" />
    </div>
  );
}
