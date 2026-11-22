import type { Metadata } from "next";
import genere from "@/lib/credits.genere.json";
import { DONNEES, LOGICIELS, MODELES, POLICES, type Credit } from "@/lib/credits";

export const metadata: Metadata = {
  title: "Crédits et licences",
  description: "Modèles, données, textes, photographies, logiciels et polices utilisés par Eterna, avec leur licence.",
};

const lien = "rounded-sm text-encre underline underline-offset-2 hover:no-underline";

/** Crédits et licences : l'attribution demandée par CC BY, CC BY-SA et les licences libres. */
export default function Credits() {
  return (
    <div className="mx-auto w-full max-w-[860px] px-6 py-12 sm:py-16 lg:px-8">
      <h1 className="text-h1 font-semibold text-encre">Crédits et licences</h1>
      <p className="mt-3 text-corps text-secondaire">
        Eterna repose sur le travail d&apos;autres personnes. Voici ce que nous utilisons, qui l&apos;a fait, et sous
        quelle licence.
      </p>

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
          Le reste de l&apos;article est omis ; dans les PDF, les mentions en écriture arabe sont remplacées par […].
          Chaque lien mène à la version citée, avec son historique.
        </p>
        <ul className="mt-4 grid gap-x-8 gap-y-1.5 text-petit sm:grid-cols-2">
          {genere.articles.map((article) => (
            <li key={article.url}>
              <a href={article.url} className={lien} target="_blank" rel="noopener noreferrer">
                {article.titre}
              </a>
            </li>
          ))}
        </ul>
      </Rubrique>

      <Rubrique id="photographies" titre="Photographies de l'accueil">
        <p className="text-corps text-secondaire">
          Images de décor, indiquées dans le domaine public par Wikimedia Commons. Ce ne sont pas des séquences
          d&apos;Eterna : elles ne sont pas vendues.
        </p>
        <ul className="mt-4 flex flex-col gap-1.5 text-petit text-secondaire">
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
    <section id={id} aria-labelledby={`${id}-titre`} className="mt-10">
      <h2 id={`${id}-titre`} className="mb-3 text-h3 font-semibold text-encre">
        {titre}
      </h2>
      {children}
    </section>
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
