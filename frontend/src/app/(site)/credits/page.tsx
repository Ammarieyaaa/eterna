import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import genere from "@/lib/credits.genere.json";
import { DONNEES, LOGICIELS, MODELES, POLICES, type Credit } from "@/lib/credits";
import { creerFormats } from "@/lib/formats";
import { normaliserLocale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return { title: t("credits.titre"), description: t("credits.description") };
}

const lien = "rounded-sm text-encre underline underline-offset-2 hover:no-underline";

/** Les rubriques, dans l'ordre de la page : on va droit à celle qu'on cherche. */
const RUBRIQUES = ["archives", "modeles", "donnees", "wikipedia", "photographies", "logiciels", "polices"] as const;

type Traducteur = Awaited<ReturnType<typeof getTranslations<"credits_page">>>;

/** Crédits et licences : l'attribution demandée par CC BY, CC BY-SA et les licences libres. */
export default async function Credits() {
  const t = await getTranslations("credits_page");
  const locale = normaliserLocale(await getLocale());
  const f = creerFormats(locale, await getTranslations("formats"));
  return (
    <div className="mx-auto w-full max-w-[860px] px-6 py-12 sm:py-16 lg:px-8">
      <h1 className="text-h1 font-semibold text-encre">{t("titre")}</h1>
      <p className="mt-3 text-corps text-secondaire">{t("intro")}</p>

      <nav aria-label={t("rubriques_aria")} className="mt-6">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 text-petit">
          {RUBRIQUES.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className={lien}>
                {t(`rubriques.${id}`)}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <Rubrique id="archives" titre={t("titres.archives")}>
        <p className="text-corps text-secondaire">{t("archives")}</p>
      </Rubrique>

      <Rubrique id="modeles" titre={t("titres.modeles")}>
        <Liste credits={MODELES} t={t} />
      </Rubrique>

      <Rubrique id="donnees" titre={t("titres.donnees")}>
        <p className="text-corps text-secondaire">{t("donnees")}</p>
        <Liste credits={DONNEES} t={t} />
      </Rubrique>

      <Rubrique id="wikipedia" titre={t("titres.wikipedia")}>
        <p className="text-corps text-secondaire">
          {t.rich("wikipedia", {
            date: f.dateLongue(genere.releve_le),
            licence: (texte) => (
              <a
                href={`https://creativecommons.org/licenses/by-sa/4.0/deed.${locale}`}
                className={lien}
                rel="license noopener noreferrer"
                target="_blank"
              >
                {texte}
              </a>
            ),
          })}
        </p>
        <Repli libelle={t("voir_articles", { n: genere.articles.length })}>
          {/* Titres des articles de Wikipédia en français, tels que cités. */}
          <ul lang="fr" className="grid gap-x-8 gap-y-1.5 text-petit sm:grid-cols-2">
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

      <Rubrique id="photographies" titre={t("titres.photographies")}>
        <p className="text-corps text-secondaire">{t("photographies")}</p>
        <Repli libelle={t("voir_photos", { n: genere.photos.length })}>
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

      <Rubrique id="logiciels" titre={t("titres.logiciels")}>
        <Liste credits={LOGICIELS} t={t} />
        <p className="mt-4 text-petit text-secondaire">{t("logiciels")}</p>
      </Rubrique>

      <Rubrique id="polices" titre={t("titres.polices")}>
        <Liste credits={POLICES} t={t} />
      </Rubrique>

      <p className="mt-10 border-t border-bordure pt-6 text-petit text-secondaire">
        {t.rich("erreur", {
          lien: (texte) => (
            <a href="/contact" className={lien}>
              {texte}
            </a>
          ),
        })}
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

/** Nom, auteur et licence : traduits s'ils contiennent des mots, sinon tels quels ; l'usage, toujours traduit. */
function Liste({ credits, t }: { credits: Credit[]; t: Traducteur }) {
  const champ = (credit: Credit, cle: "nom" | "auteur" | "licence") => {
    const chemin = `items.${credit.id}.${cle}` as never;
    return t.has(chemin) ? t(chemin) : credit[cle];
  };
  return (
    <ul className="mt-4 divide-y divide-bordure rounded-xl border border-bordure bg-surface">
      {credits.map((credit) => (
        <li key={credit.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
          <p className="min-w-0 text-corps text-encre">
            <a href={credit.url} className={lien} target="_blank" rel="noopener noreferrer">
              {champ(credit, "nom")}
            </a>
            <span className="block text-petit text-secondaire">
              {champ(credit, "auteur")} · {t(`items.${credit.id}.usage` as never)}
            </span>
          </p>
          <p className="shrink-0 font-narrow text-meta text-secondaire sm:max-w-[16rem] sm:text-end">{champ(credit, "licence")}</p>
        </li>
      ))}
    </ul>
  );
}
