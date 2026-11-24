"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CaseACocher } from "@/components/CaseACocher";
import { classesSaisie } from "@/components/Champ";
import { ChampRecherche } from "@/components/ChampRecherche";
import { EtatEcran } from "@/components/EtatEcran";
import { Resultat } from "@/components/Resultat";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import { EXEMPLES_RECHERCHE, LANGUES_FILTRE, REGIONS, USAGES, type PageResultats } from "@/lib/recherche";
import { MentionIA } from "@/components/MentionIA";
import { useMentions } from "@/lib/transparence";

const FILTRES = ["usage", "region", "langue", "de", "a"] as const;

type Etat =
  | { etat: "chargement" }
  | { etat: "erreur"; message: string }
  | { etat: "pret"; donnees: PageResultats };

/**
 * `recherche` : la chaîne de requête de l'URL, lue par la page serveur. Les filtres
 * changent l'URL (router.replace), ce qui rend de nouveau la page avec les nouveaux paramètres.
 */
export function PageRecherche({ connecte, recherche }: { connecte: boolean; recherche: string }) {
  const t = useTranslations("recherche");
  const tListes = useTranslations("listes");
  const f = useFormats();
  const mentions = useMentions();
  const params = new URLSearchParams(recherche);
  const router = useRouter();
  const chemin = usePathname();
  const q = params.get("q")?.trim() ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const cle = params.toString();

  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [favoris, setFavoris] = useState<Set<string>>(new Set());
  const [essai, setEssai] = useState(0);
  // Sur mobile, les filtres sont repliés : les résultats viennent d'abord.
  const [filtresOuverts, setFiltresOuverts] = useState(false);

  useEffect(() => {
    if (!q) return;
    let annule = false;
    setEtat({ etat: "chargement" });
    api
      .lire<PageResultats>(`/recherche?${cle}`)
      .then((donnees) => !annule && setEtat({ etat: "pret", donnees }))
      .catch((e: unknown) => {
        if (annule) return;
        const message =
          e instanceof ErreurApi && e.code === "invalide"
            ? t("invalide")
            : e instanceof Error
              ? e.message
              : t("echec");
        setEtat({ etat: "erreur", message });
      });
    return () => {
      annule = true;
    };
  }, [cle, q, essai, t]);

  useEffect(() => {
    if (!connecte) return;
    api
      .lire<string[]>("/favoris")
      .then((ids) => setFavoris(new Set(ids)))
      .catch(() => setFavoris(new Set()));
  }, [connecte]);

  /** Met à jour l'URL (lien partageable) ; un changement de filtre revient en page 1. */
  const changer = useCallback(
    (modifs: Record<string, string | null>, garderPage = false) => {
      const suite = new URLSearchParams(recherche);
      for (const [cle, valeur] of Object.entries(modifs)) {
        if (valeur) suite.set(cle, valeur);
        else suite.delete(cle);
      }
      if (!garderPage) suite.delete("page");
      router.replace(`${chemin}?${suite.toString()}`, { scroll: false });
    },
    [chemin, recherche, router],
  );

  const filtresActifs = FILTRES.some((f) => params.get(f));
  const nombreFiltres = FILTRES.filter((f) => params.get(f)).length;

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-12 pb-24 lg:px-16">
      <ChampRecherche valeur={q} className="max-w-[760px]" />

      {!q ? (
        <SansRecherche />
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-corps text-secondaire" aria-live="polite">
              {etat.etat === "pret"
                ? t("sequences_trouvees", { n: etat.donnees.total })
                : " "}
            </p>
            <p className="text-petit text-encre">{t("trier_proches")}</p>
          </div>

          {params.get("archive") && (
            <p className="mt-3 flex flex-wrap items-center gap-3 text-petit text-secondaire">
              {t("seulement_archive")}
              <button
                type="button"
                onClick={() => changer({ archive: null })}
                className="text-encre underline underline-offset-2 hover:no-underline"
              >
                {t("voir_toutes_archives")}
              </button>
            </p>
          )}

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr] lg:gap-10">
            <button
              type="button"
              aria-expanded={filtresOuverts}
              aria-controls="filtres-recherche"
              onClick={() => setFiltresOuverts((o) => !o)}
              className="inline-flex h-11 items-center gap-2 self-start justify-self-start rounded-full border border-bordure-forte px-5 text-corps font-medium text-encre hover:bg-surface lg:hidden"
            >
              {filtresOuverts ? t("masquer_filtres") : t("filtrer")}
              {nombreFiltres > 0 && (
                <span className="rounded-full bg-encre px-2 py-0.5 text-legende text-inverse">{nombreFiltres}</span>
              )}
            </button>
            <aside
              id="filtres-recherche"
              aria-label={t("filtres")}
              className={cx("flex-col gap-8 lg:flex", filtresOuverts ? "flex" : "hidden")}
            >
              <GroupeFiltre
                titre={t("usage_autorise")}
                nom="usage"
                options={USAGES.map((u) => ({ valeur: u, libelle: tListes(`usages.${u}`) }))}
                actuel={params.get("usage")}
                changer={changer}
              />
              <GroupeFiltre
                titre={t("region")}
                nom="region"
                options={REGIONS.map((r) => ({ valeur: r.valeur, libelle: tListes(`regions.${r.cle}`) }))}
                actuel={params.get("region")}
                changer={changer}
              />
              <GroupeFiltre
                titre={t("langue")}
                nom="langue"
                options={LANGUES_FILTRE.map((l) => ({ valeur: l, libelle: f.langue(l) ?? l }))}
                actuel={params.get("langue")}
                changer={changer}
              />
              <Epoque de={params.get("de")} a={params.get("a")} changer={changer} />
              {filtresActifs && (
                <button
                  type="button"
                  onClick={() => changer(Object.fromEntries(FILTRES.map((f) => [f, null])))}
                  className="self-start text-petit text-encre underline underline-offset-2"
                >
                  {t("effacer_filtres")}
                </button>
              )}
            </aside>

            <section aria-label={t("resultats")} aria-busy={etat.etat === "chargement"}>
              {etat.etat === "chargement" && <Squelettes />}
              {etat.etat === "erreur" && (
                <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />
              )}
              {etat.etat === "pret" && etat.donnees.resultats.length === 0 && (
                <EtatEcran
                  etat="vide"
                  message={t("aucun_resultat_message")}
                  action={<Exemples />}
                />
              )}
              {etat.etat === "pret" && etat.donnees.resultats.length > 0 && (
                <>
                  <MentionIA className="mb-3">{mentions.recherche}</MentionIA>
                  <div className="border-t border-bordure">
                    {etat.donnees.resultats.map((r) => (
                      <Resultat
                        key={r.id}
                        resultat={r}
                        connecte={connecte}
                        favori={favoris.has(r.id)}
                        retour={`${chemin}?${cle}`}
                      />
                    ))}
                  </div>
                  <Pagination
                    page={page}
                    total={etat.donnees.total}
                    parPage={etat.donnees.par_page}
                    aller={(p) => changer({ page: String(p) }, true)}
                  />
                </>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

type Option = { valeur: string; libelle: string };

/** Une valeur par groupe (comme l'API) : cocher une case décoche les autres. */
function GroupeFiltre({
  titre,
  nom,
  options,
  actuel,
  changer,
}: {
  titre: string;
  nom: string;
  options: Option[];
  actuel: string | null;
  changer: (m: Record<string, string | null>) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-corps font-medium text-encre">{titre}</legend>
      {options.map((o) => (
        <CaseACocher
          key={o.valeur}
          libelle={o.libelle}
          checked={actuel === o.valeur}
          onChange={(e) => changer({ [nom]: e.target.checked ? o.valeur : null })}
        />
      ))}
    </fieldset>
  );
}

function Epoque({
  de,
  a,
  changer,
}: {
  de: string | null;
  a: string | null;
  changer: (m: Record<string, string | null>) => void;
}) {
  const t = useTranslations("recherche");
  function appliquer(formulaire: HTMLFormElement) {
    const donnees = new FormData(formulaire);
    const valeur = (cle: string) => {
      const texte = String(donnees.get(cle) ?? "").trim();
      return /^\d{4}$/.test(texte) ? texte : null;
    };
    changer({ de: valeur("de"), a: valeur("a") });
  }
  return (
    <form
      key={`${de}-${a}`}
      onSubmit={(e) => {
        e.preventDefault();
        appliquer(e.currentTarget);
      }}
      onBlur={(e) => appliquer(e.currentTarget)}
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-corps font-medium text-encre">{t("epoque")}</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {(["de", "a"] as const).map((cle) => (
            <label key={cle} className="flex flex-col gap-1.5 text-petit text-secondaire">
              {cle === "de" ? t("de") : t("a")}
              <input
                name={cle}
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                placeholder={cle === "de" ? "1960" : "1995"}
                defaultValue={(cle === "de" ? de : a) ?? ""}
                className={classesSaisie}
              />
            </label>
          ))}
        </div>
      </fieldset>
    </form>
  );
}

function Pagination({
  page,
  total,
  parPage,
  aller,
}: {
  page: number;
  total: number;
  parPage: number;
  aller: (p: number) => void;
}) {
  const t = useTranslations("recherche");
  const pages = Math.max(1, Math.ceil(total / parPage));
  return (
    <nav aria-label={t("pages_resultats")} className="mt-6 flex items-center gap-4">
      {page > 1 && (
        <button type="button" onClick={() => aller(page - 1)} className="inline-flex items-center gap-1 text-petit text-encre">
          <ChevronLeft aria-hidden="true" className="rtl:-scale-x-100 size-4" /> {t("page_precedente")}
        </button>
      )}
      <p className="text-petit text-secondaire">
        {t("page_sur", { page, pages })}
      </p>
      {page < pages && (
        <button type="button" onClick={() => aller(page + 1)} className="inline-flex items-center gap-1 text-petit text-encre">
          {t("page_suivante")} <ChevronRight aria-hidden="true" className="rtl:-scale-x-100 size-4" />
        </button>
      )}
    </nav>
  );
}

function Squelettes() {
  const t = useTranslations("recherche");
  return (
    <div role="status" aria-label={t("chargement")} className="border-t border-bordure">
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid animate-pulse grid-cols-[170px_1fr] gap-5 border-b border-bordure py-5">
          <div className="aspect-[16/9] rounded-md bg-sureleve" />
          <div className="flex flex-col gap-3">
            <div className="h-5 w-1/3 rounded bg-sureleve" />
            <div className="h-4 w-1/2 rounded bg-sureleve" />
            <div className="h-4 w-2/3 rounded bg-sureleve" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Exemples() {
  const t = useTranslations("listes.exemples");
  return (
    <ul className="flex flex-wrap justify-center gap-2">
      {EXEMPLES_RECHERCHE.map((cle) => (
        <li key={cle}>
          <Link
            href={`/recherche?q=${encodeURIComponent(t(cle))}`}
            className="inline-flex rounded-full bg-sureleve px-3 py-1.5 text-petit text-encre hover:bg-bordure"
          >
            {t(cle)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SansRecherche() {
  const t = useTranslations("recherche");
  return (
    <div className="mt-10">
      <EtatEcran
        etat="vide"
        message={t("sans_recherche")}
        action={<Exemples />}
      />
    </div>
  );
}
