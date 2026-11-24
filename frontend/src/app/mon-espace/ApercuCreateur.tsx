"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LienBouton } from "@/components/Bouton";
import { BarrePartage } from "@/components/Graphiques";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import { usageConnu, useTextesLicence, type DemandeEducation, type Licence } from "@/lib/licences";

/**
 * B8 · Tableau de bord du créateur, sur le modèle de celui de l'archiveur (C1) : salutation et
 * action principale, une bande de chiffres, la part reversée aux archiveurs (règle 11, visible
 * des deux côtés), puis ses séquences sous licence. Surfaces claires, comme l'espace archiveur.
 */
export function ApercuCreateur({
  nom,
  licences,
  demandes,
  favoris,
}: {
  nom: string;
  licences: Licence[];
  demandes: DemandeEducation[];
  favoris: number;
}) {
  const t = useTranslations("apercu_createur");
  const f = useFormats();
  const tl = useTextesLicence();
  const nomUsage = (u: string) => {
    const connu = usageConnu(u);
    return connu ? tl.libelle(connu) : u;
  };
  const actives = licences.filter((l) => l.statut === "active");
  const paye = licences.reduce((s, l) => s + l.prix_millimes, 0);
  const archiveurs = licences.reduce((s, l) => s + l.part_archiveur_millimes, 0);
  const enCours = demandes.filter((d) => d.decision === "en_attente").length;
  const aRenouveler = licences.filter((l) => l.renouvelable).length;
  // Une séquence n'apparaît qu'une fois, même avec plusieurs licences.
  const sequences = [...new Map(actives.map((l) => [l.sequence_id, l])).values()];
  const aujourdhui = f.date(new Date(), { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-narrow text-meta text-secondaire first-letter:uppercase">{aujourdhui}</p>
          <h1 className="mt-1 text-h1 font-semibold">{t("bonjour", { nom })}</h1>
        </div>
        <LienBouton href="/recherche">
          <Search aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t("trouver")}
        </LienBouton>
      </div>

      <section aria-label={t("vue_ensemble")} className="grid overflow-hidden rounded-xl bg-surface sm:grid-cols-2 lg:grid-cols-4">
        <Chiffre
          qui={t("licences.qui")}
          point="bg-succes"
          valeur={f.nombre(actives.length)}
          unite={t("licences.unite", { n: actives.length })}
          href="/mon-espace?onglet=licences"
        >
          {aRenouveler > 0 ? t("licences.a_renouveler", { n: aRenouveler }) : t("licences.pretes", { n: actives.length })}
        </Chiffre>
        <Chiffre qui={t("paye.qui")} point="bg-accent" valeur={f.prix(paye)} unite={t("paye.unite")} href="/mon-espace?onglet=factures">
          {t("paye.aide")}
        </Chiffre>
        <Chiffre
          qui={t("education.qui")}
          point="bg-alerte"
          valeur={f.nombre(enCours)}
          unite={t("education.unite", { n: enCours })}
          href="/mon-espace?onglet=demandes"
        >
          {t("education.aide")}
        </Chiffre>
        <Chiffre
          qui={t("favoris.qui")}
          point="bg-attenue"
          valeur={f.nombre(favoris)}
          unite={t("favoris.unite", { n: favoris })}
          href="/mon-espace?onglet=favoris"
          fin
        >
          {t("favoris.aide")}
        </Chiffre>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(300px,1fr)]">
        <section aria-labelledby="titre-sequences" className="rounded-xl bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="titre-sequences" className="text-h3 font-semibold">
              {t("sequences.titre")}
            </h2>
            {sequences.length > 0 && (
              <Link href="/mon-espace?onglet=licences" className="text-petit text-encre underline underline-offset-4">
                {t("sequences.toutes")}
              </Link>
            )}
          </div>
          {sequences.length > 0 ? (
            <ul aria-label={t("sequences.titre")} className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3">
              {sequences.map((l) => (
                <li key={l.sequence_id} className="min-w-0">
                  <Link href={`/sequences/${l.sequence_id}`} className="group block rounded-lg">
                    <span className="relative block aspect-video overflow-hidden rounded-lg bg-sureleve">
                      {l.vignette ? (
                        // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
                        <img
                          src={l.vignette}
                          alt=""
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 grid place-items-center font-narrow text-legende text-secondaire"
                        >
                          {t("sequences.pas_apercu")}
                        </span>
                      )}
                    </span>
                    <span className="mt-2 block truncate text-petit font-medium text-encre group-hover:underline">
                      {l.sequence_titre ?? t("sequences.sans_titre")}
                    </span>
                    <span className="block truncate font-narrow text-legende text-secondaire">
                      {[nomUsage(l.usage), l.archiveur].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-corps text-secondaire">
              {t("sequences.vide")}
            </p>
          )}
        </section>

        <section aria-labelledby="titre-partage" className="rounded-xl bg-surface p-6">
          <h2 id="titre-partage" className="text-h3 font-semibold">
            {t("partage.titre")}
          </h2>
          {paye > 0 ? (
            <>
              <p className="mt-2 text-petit text-secondaire">
                {t.rich("partage.texte", {
                  total: f.prix(paye),
                  archiveurs: f.prix(archiveurs),
                  fort: (texte) => <span className="font-medium text-encre">{texte}</span>,
                })}
              </p>
              <div className="mt-4">
                <BarrePartage
                  libelle={t("partage.barre", { archiveurs: f.prix(archiveurs), eterna: f.prix(paye - archiveurs) })}
                  parts={[
                    { libelle: t("partage.part_archiveurs"), valeur: archiveurs, texte: f.prix(archiveurs), principale: true },
                    { libelle: t("partage.part_eterna"), valeur: paye - archiveurs, texte: f.prix(paye - archiveurs) },
                  ]}
                />
              </div>
            </>
          ) : (
            <p className="mt-2 text-petit text-secondaire">
              {t("partage.regle")}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Une case de la bande de chiffres, comme les étapes du tableau de bord de l'archiveur. */
function Chiffre({
  qui,
  point,
  valeur,
  unite,
  href,
  fin,
  children,
}: {
  qui: string;
  point: string;
  valeur: string;
  unite: string;
  href: string;
  fin?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cx(
        "group relative flex min-h-36 flex-col gap-2 p-5 transition-colors hover:bg-sureleve/60",
        !fin && "border-b border-bordure sm:odd:border-e lg:border-e lg:border-b-0",
      )}
    >
      <span className="flex items-center gap-2 font-narrow text-meta text-secondaire">
        <span aria-hidden="true" className={cx("size-2 rounded-full", point)} />
        {qui}
      </span>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-h1 font-semibold">{valeur}</span>
        <span className="font-narrow text-meta text-secondaire">{unite}</span>
      </p>
      <p className="mt-auto flex items-center justify-between gap-2 text-petit text-secondaire">
        {children}
        <ArrowRight aria-hidden="true" className="rtl:-scale-x-100 size-4 opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={1.75} />
      </p>
    </Link>
  );
}
