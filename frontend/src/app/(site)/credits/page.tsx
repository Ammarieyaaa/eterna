import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import genere from "@/lib/credits.genere.json";
import { DONNEES, LOGICIELS, MODELES, POLICES, type Credit } from "@/lib/credits";

export const metadata: Metadata = {
  title: "Crédits et licences",
  description: "Modèles, données, textes, photographies, logiciels et polices utilisés par Eterna, avec leur licence.",
};

const lien = "rounded-sm text-encre underline underline-offset-2 hover:no-underline";

/** Les rubriques, dans l'ordre de la page : on va droit à celle qu'on cherche. */
const RUBRIQUES = [
  { id: "archives", titre: "Archives" },
  { id: "modeles", titre: "Modèles d'IA" },
  { id: "donnees", titre: "Jeux de données" },
  { id: "wikipedia", titre: "Textes de la fiche culturelle" },
  { id: "photographies", titre: "Photographies" },
  { id: "logiciels", titre: "Logiciels" },
  { id: "polices", titre: "Polices et icônes" },
];

/** Crédits et licences : l'attribution demandée par CC BY, CC BY-SA et les licences libres. */
export default function Credits() {
  return (
    <div className="mx-auto w-full max-w-[860px] px-6 py-12 sm:py-16 lg:px-8">
      <h1 className="text-h1 font-semibold text-encre">Crédits et licences</h1>
      <p className="mt-3 text-corps text-secondaire">
        Eterna repose sur le travail d&apos;autres personnes. Voici ce que nous utilisons, qui l&apos;a fait, et sous
        quelle licence.
      </p>

      <nav aria-label="Rubriques de la page" className="mt-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-petit">
          {RUBRIQUES.map((r) => (
            <li key={r.id}>
              <a href={`#${r.id}`} className={lien}>
                {r.titre}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Rubrique id="archives" titre="Les archives">
        <p className="text-corps text-secondaire">
          Les vidéos, leurs images et leurs sons appartiennent à ceux qui les ont faits ou déposés : aucune licence de
          cette page ne s&apos;y applique. Chaque séquence a sa propre licence, choisie par son archiveur. Aucune
          archive ne sert à entraîner un modèle sans accord séparé.
        </p>
      </Rubrique>

      <Rubrique id="modeles" titre="Modèles d'IA, tous exécutés en local">
        <Liste credits={MODELES} />
      </Rubrique>

      <Rubrique id="donnees" titre="Jeux de données de nos mesures">
        <p className="text-corps text-secondaire">
          Ils servent à mesurer, jamais à entraîner. Nous n&apos;en redistribuons que quelques phrases citées en
          exemple.
        </p>
        <Liste credits={DONNEES} />
      </Rubrique>

      <Rubrique id="wikipedia" titre="Textes de la fiche culturelle">
        <p className="text-corps text-secondaire">
          La première phrase de chacun de ces articles de Wikipédia en français, par leurs contributrices et
          contributeurs, sous licence{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" className={lien} rel="license noopener noreferrer" target="_blank">
            CC BY-SA 4.0
          </a>
          . Relevées le {new Date(genere.releve_le).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" })}.
          Le reste de l&apos;article est omis ; dans les PDF, l&apos;arabe est affiché sans ses voyelles brèves.
          Chaque lien mène à la version citée, avec son historique.
        </p>
        <Repli libelle={`Voir les ${genere.articles.length} articles`}>
          <ul className="grid gap-x-8 gap-y-1.5 text-petit sm:grid-cols-2">
            {genere.articles.map((article) => (
              <li key={article.url}>
                <a href={article.url} className={lien} target="_blank" rel="noopener noreferrer">
                  {article.titre}
                </a>
              </li>
            ))}
          </ul>
        </Repli>
      </Rubrique>

      <Rubrique id="photographies" titre="Photographies de l'accueil">
        <p className="text-corps text-secondaire">
          Images de décor, indiquées dans le domaine public par Wikimedia Commons. Ce ne sont pas des séquences
          d&apos;Eterna : elles ne sont pas vendues.
        </p>
        <Repli libelle={`Voir les ${genere.photos.length} photographies`}>
          <ul className="flex flex-col gap-1.5 text-petit text-secondaire">
            {genere.photos.map((photo) => (
              <li key={photo.fichier}>
                <a href={photo.url} className={lien} target="_blank" rel="noopener noreferrer">
                  {photo.fichier.replace(/\.jpg$/, "").replaceAll("-", " ")}
                </a>
                {" · "}
                {photo.auteur}
              </li>
            ))}
          </ul>
        </Repli>
      </Rubrique>

      <Rubrique id="logiciels" titre="Logiciels">
        <Liste credits={LOGICIELS} />
        <p className="mt-4 text-petit text-secondaire">
          Leurs propres dépendances gardent leur licence, fournie avec chaque paquet. FFmpeg et MinIO sont utilisés
          tels quels, sans modification, comme programmes séparés.
        </p>
      </Rubrique>

      <Rubrique id="polices" titre="Polices et icônes">
        <Liste credits={POLICES} />
      </Rubrique>

      <p className="mt-10 border-t border-bordure pt-6 text-petit text-secondaire">
        Une erreur ou un oubli ?{" "}
        <a href="/contact" className={lien}>
          Écrivez-nous
        </a>
        , nous corrigerons.
      </p>
    </div>
  );
}

function Rubrique({ id, titre, children }: { id: string; titre: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="mt-10 scroll-mt-24">
      <h2 id={`${id}-titre`} className="mb-3 text-h3 font-semibold text-encre">
        {titre}
      </h2>
      {children}
    </section>
  );
}

/**
 * Longue liste repliée par défaut : les liens restent dans la page (l'attribution est
 * due), mais n'en occupent plus la moitié. Un <details> natif s'ouvre au clavier.
 */
function Repli({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <details className="group mt-4 rounded-xl border border-bordure bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-5 py-3.5 text-corps font-medium text-encre hover:bg-fond focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre [&::-webkit-details-marker]:hidden">
        {libelle}
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-secondaire transition-transform group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={1.75}
        />
      </summary>
      <div className="border-t border-bordure px-5 py-4">{children}</div>
    </details>
  );
}

function Liste({ credits }: { credits: Credit[] }) {
  return (
    <ul className="mt-4 divide-y divide-bordure rounded-xl border border-bordure bg-surface">
      {credits.map((credit) => (
        <li key={credit.nom} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
          <p className="min-w-0 text-corps text-encre">
            <a href={credit.url} className={lien} target="_blank" rel="noopener noreferrer">
              {credit.nom}
            </a>
            <span className="block text-petit text-secondaire">
              {credit.auteur} · {credit.usage}
            </span>
          </p>
          <p className="shrink-0 font-narrow text-meta text-secondaire sm:max-w-[16rem] sm:text-right">{credit.licence}</p>
        </li>
      ))}
    </ul>
  );
}
