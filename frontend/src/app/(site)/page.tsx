import Link from "next/link";
import { LienBouton } from "@/components/Bouton";
import { lireSession } from "@/lib/session";
import { LANGUES_EXPLORER, REGIONS, THEMES } from "@/lib/recherche";
import { AjouteesCetteSemaine } from "./_accueil/AjouteesCetteSemaine";
import { BarreRechercheAccueil } from "./_accueil/BarreRechercheAccueil";

const ETAPES = [
  {
    titre: "Cherchez",
    texte: "Décrivez la scène avec vos mots. La recherche comprend les vidéos dans leur langue.",
  },
  {
    titre: "Choisissez votre licence",
    texte: "Selon votre usage : documentaire, cours ou réseaux sociaux. Gratuit pour l'éducation, sur justificatif.",
  },
  {
    titre: "Téléchargez",
    texte: "La vidéo en haute qualité, ses sous-titres et votre attestation de licence.",
  },
];

/** B1 · Accueil (maquette docs/maquettes/B1.jpg). */
export default async function Accueil() {
  const utilisateur = await lireSession();

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-24 pb-28 lg:px-16">
      <section aria-labelledby="titre-accueil">
        <h1 id="titre-accueil" className="text-display font-semibold">
          Retrouvez la scène exacte.
        </h1>
        <p className="mt-5 max-w-[640px] text-corps-large text-secondaire">
          Des archives filmées de toute la francophonie. Décrivez ce que vous cherchez avec vos mots, regardez, puis
          obtenez la licence.
        </p>
        <BarreRechercheAccueil className="mt-8 max-w-[760px]" />
      </section>

      <section aria-labelledby="titre-explorer" className="mt-28">
        <h2 id="titre-explorer" className="text-h2 font-semibold">
          Explorer les archives
        </h2>
        <div className="mt-8 grid gap-10 sm:grid-cols-3">
          <ListeExplorer
            titre="Par région"
            liens={REGIONS.map((region) => ({
              libelle: region,
              href: `/recherche?${new URLSearchParams({ q: region, region })}`,
            }))}
          />
          <ListeExplorer
            titre="Par langue"
            liens={LANGUES_EXPLORER.map(({ code, libelle }) => ({
              libelle,
              href: `/recherche?${new URLSearchParams({ q: `archives en ${libelle}`, langue: code })}`,
            }))}
          />
          <ListeExplorer
            titre="Par thème"
            liens={THEMES.map((theme) => ({
              libelle: theme,
              href: `/recherche?${new URLSearchParams({ q: theme })}`,
            }))}
          />
        </div>
      </section>

      <AjouteesCetteSemaine connecte={utilisateur !== null} className="mt-24" />

      <section aria-labelledby="titre-etapes" className="mt-24">
        <h2 id="titre-etapes" className="text-h2 font-semibold">
          Comment obtenir une séquence
        </h2>
        <ol className="mt-8 grid gap-10 sm:grid-cols-3">
          {ETAPES.map((etape, i) => (
            <li key={etape.titre}>
              <span
                aria-hidden="true"
                className="inline-flex size-7 items-center justify-center rounded-full bg-surface text-petit font-medium"
              >
                {i + 1}
              </span>
              <h3 className="mt-4 text-h3 font-semibold">{etape.titre}</h3>
              <p className="mt-2 max-w-[380px] text-corps text-secondaire">{etape.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="titre-archiveurs"
        className="mt-24 flex flex-col gap-6 rounded-xl bg-surface px-8 py-10 sm:flex-row sm:items-center sm:justify-between lg:px-11"
      >
        <div>
          <h2 id="titre-archiveurs" className="text-h2 font-semibold">
            Vous gardez des films ou des enregistrements ?
          </h2>
          <p className="mt-3 max-w-[560px] text-corps-large text-secondaire">
            Déposez-les : vous vérifiez tout, vous fixez le prix et vous recevez 70 % de chaque licence.
          </p>
        </div>
        <LienBouton href="/inscription?profil=archiveur" className="shrink-0">
          Déposer des archives
        </LienBouton>
      </section>
    </div>
  );
}

function ListeExplorer({ titre, liens }: { titre: string; liens: Array<{ libelle: string; href: string }> }) {
  return (
    <div>
      <h3 className="text-corps text-secondaire">{titre}</h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {liens.map((lien) => (
          <li key={lien.href}>
            <Link href={lien.href} className="rounded-sm text-corps-large text-encre hover:underline">
              {lien.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
