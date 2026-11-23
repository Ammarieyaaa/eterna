import Link from "next/link";
import { Check, FileText, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cx } from "@/lib/classes";
import { BarreRechercheAccueil } from "./_accueil/BarreRechercheAccueil";
import { BandePellicule } from "./_accueil/BandePellicule";
import { DecrivezUneScene } from "./_accueil/DecrivezUneScene";
import { ExplorerArchives } from "./_accueil/ExplorerArchives";
import { Timecode } from "./_accueil/Timecode";

/** Bloc de section : mêmes bords que l'en-tête et le haut de page, grand espace vertical. */
const BLOC = "mx-auto max-w-[1440px] px-6 py-24 sm:py-32 lg:px-16";

type EtapeData = { titre: string; texte: string };
type LicenceData = { nom: string; detail: string };
type FichierData = { nom: string; type: string };

/** B1 · Accueil (maquette docs/maquettes/B1.jpg). */
export default async function Accueil() {
  const t = await getTranslations("accueil");

  const etapes: Array<EtapeData & { fragment: React.ReactNode }> = [
    {
      titre: t("etapes.0.titre"),
      texte: t("etapes.0.texte"),
      fragment: <FragmentRecherche exemple={t("fragment_recherche_exemple")} chercher={t("fragment_chercher")} />,
    },
    {
      titre: t("etapes.1.titre"),
      texte: t("etapes.1.texte"),
      fragment: (
        <FragmentLicence
          options={[
            { nom: t("fragment_licence.0.nom"), detail: t("fragment_licence.0.detail") },
            { nom: t("fragment_licence.1.nom"), detail: t("fragment_licence.1.detail") },
            { nom: t("fragment_licence.2.nom"), detail: t("fragment_licence.2.detail") },
          ]}
        />
      ),
    },
    {
      titre: t("etapes.2.titre"),
      texte: t("etapes.2.texte"),
      fragment: (
        <FragmentFichiers
          fichiers={[
            { nom: t("fragment_fichiers.0.nom"), type: t("fragment_fichiers.0.type") },
            { nom: t("fragment_fichiers.1.nom"), type: t("fragment_fichiers.1.type") },
            { nom: t("fragment_fichiers.2.nom"), type: t("fragment_fichiers.2.type") },
          ]}
        />
      ),
    },
  ];

  return (
    <>
      {/* Salle de cinéma : grain, rayures, coins de viseur et timecode ; l'en-tête est posé dessus. */}
      <section
        aria-labelledby="titre-accueil"
        className="salle relative isolate bg-fond text-encre flex min-h-svh flex-col justify-center overflow-hidden pt-[120px] pb-10 sm:pt-[136px]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <div className="pellicule-grain" />
          <div className="pellicule-vignette" />
          <div className="pellicule-rideau" />
          <span className="pellicule-rayure left-[18%] [animation-delay:-.4s]" />
          <span className="pellicule-rayure left-[63%] [animation-delay:-1.7s]" />
          <span className="pellicule-rayure left-[84%] [animation-delay:-2.3s]" />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 hidden sm:block"
        >
          <span className="absolute bottom-0 left-0 size-8 border-b-[1.5px] border-l-[1.5px] border-encre/50" />
          <span className="absolute right-0 bottom-0 size-8 border-r-[1.5px] border-b-[1.5px] border-encre/50" />
        </span>
        <Timecode className="absolute right-10 bottom-8 z-10 hidden items-center gap-2 text-petit text-encre sm:flex" />

        {/* w-full : dans la colonne flex, mx-auto seul rétrécit le bloc à son contenu et le fait déborder sur mobile. */}
        <div className="mx-auto w-full max-w-[1440px] px-6 text-center lg:px-16">
          <h1
            id="titre-accueil"
            className="text-[44px] leading-[1] font-bold tracking-[-0.045em] sm:text-[72px] lg:text-[104px] [text-shadow:0_0_40px_rgb(236_232_225/0.12)]"
          >
            {t("titre")}
          </h1>
          <p className="mx-auto mt-5 max-w-[640px] text-corps-large text-secondaire">
            {t("sous_titre")}
          </p>
          <BarreRechercheAccueil className="mx-auto mt-8 max-w-[680px]" />
        </div>

        <BandePellicule className="mt-6" />
      </section>

      {/* Toute la page suit le mode choisi (clair par défaut), la salle du haut comprise. */}
      <div>
        <div className={BLOC}>
          <DecrivezUneScene />
        </div>

        <section aria-labelledby="titre-etapes" className="bg-surface">
          <div className={BLOC}>
            <h2
              id="titre-etapes"
              className="max-w-[720px] text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[48px]"
            >
              {t("titre_etapes")}
            </h2>
            <ol className="mt-12 grid gap-6 lg:grid-cols-3">
              {etapes.map((etape, i) => (
                <li
                  key={etape.titre}
                  className="carte-salle flex min-w-0 flex-col overflow-hidden rounded-xl bg-fond p-6 sm:p-8"
                >
                  <div
                    aria-hidden="true"
                    className="flex h-[188px] items-center"
                  >
                    {etape.fragment}
                  </div>
                  <p className="mt-8 font-narrow text-petit text-secondaire">
                    {t("etape_numero", { n: i + 1 })}
                  </p>
                  <h3 className="mt-1 text-h3 font-semibold">{etape.titre}</h3>
                  <p className="mt-2 text-corps text-secondaire">
                    {etape.texte}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="titre-explorer">
          <div className={BLOC}>
            <h2
              id="titre-explorer"
              className="text-[32px] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-[48px]"
            >
              {t("titre_explorer")}
            </h2>
            <ExplorerArchives />
          </div>
        </section>

        {/* Bande sang-de-bœuf pleine largeur, identique dans les deux modes : l'appel aux archiveurs, avec le fait qui compte (règle 11). */}
        <section
          aria-labelledby="titre-archiveurs"
          className="bg-[#7d0c14] text-[#fff]"
        >
          <div
            className={cx(
              BLOC,
              "flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between",
            )}
          >
            <h2
              id="titre-archiveurs"
              className="max-w-[1000px] text-[30px] leading-[1.12] font-semibold tracking-[-0.02em] sm:text-[48px]"
            >
              {t("titre_archiveurs")}{" "}
              <span className="text-[#fff]/70">
                {t("sous_titre_archiveurs")}
              </span>
            </h2>
            <Link
              href="/inscription?profil=archiveur"
              className="bouton-salle inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-[#fff] px-7 text-corps font-medium text-[#1f1415] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#fff]"
            >
              {t("cta_archiveurs")}
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

/* Fragments de l'interface réelle, décoratifs (aria-hidden) : le texte de l'étape dit la même chose. */

function FragmentRecherche({ exemple, chercher }: { exemple: string; chercher: string }) {
  return (
    <div className="w-full">
      <div className="flex h-12 items-center gap-3 rounded-full bg-surface pr-1.5 pl-4">
        <Search
          className="size-4 shrink-0 text-secondaire"
          strokeWidth={1.75}
        />
        <span className="min-w-0 flex-1">
          <span className="fragment-frappe text-petit text-encre">
            {exemple}
          </span>
        </span>
        <span className="rounded-full bg-accent px-3.5 py-1.5 text-[13px] font-medium text-sur-accent">
          {chercher}
        </span>
      </div>
    </div>
  );
}

function FragmentLicence({ options }: { options: LicenceData[] }) {
  return (
    <ul className="fragment-licence w-full rounded-lg bg-surface p-1.5">
      {options.map((o) => (
        <li
          key={o.nom}
          className="flex items-center gap-3 rounded-md px-3 py-2.5"
        >
          <span className="fragment-radio size-3.5 shrink-0 rounded-full border border-bordure-forte" />
          <span className="min-w-0 flex-1 truncate text-petit text-encre">
            {o.nom}
          </span>
          <span className="min-w-0 truncate text-[13px] text-secondaire">
            {o.detail}
          </span>
        </li>
      ))}
    </ul>
  );
}

function FragmentFichiers({ fichiers }: { fichiers: FichierData[] }) {
  return (
    <ul className="fragment-fichiers w-full rounded-lg bg-surface p-1.5">
      {fichiers.map((f) => (
        <li
          key={f.type}
          className="flex items-center gap-3 rounded-md px-3 py-2.5"
        >
          <FileText
            className="size-4 shrink-0 text-secondaire"
            strokeWidth={1.75}
          />
          <span className="min-w-0 flex-1 truncate text-petit text-encre">
            {f.nom}
          </span>
          <span className="font-narrow text-[13px] text-secondaire">
            {f.type}
          </span>
          <Check
            className="fragment-coche size-4 shrink-0 text-succes"
            strokeWidth={2.25}
          />
        </li>
      ))}
    </ul>
  );
}
