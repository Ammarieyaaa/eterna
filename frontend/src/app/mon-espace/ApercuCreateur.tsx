"use client";

import { ArrowRight, Search } from "lucide-react";
import Link from "next/link";
import { LienBouton } from "@/components/Bouton";
import { BarrePartage } from "@/components/Graphiques";
import { cx } from "@/lib/classes";
import { LIBELLES_USAGE, type DemandeEducation, type Licence } from "@/lib/licences";
import { formaterPrix } from "@/lib/recherche";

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
  const actives = licences.filter((l) => l.statut === "active");
  const paye = licences.reduce((s, l) => s + l.prix_millimes, 0);
  const archiveurs = licences.reduce((s, l) => s + l.part_archiveur_millimes, 0);
  const enCours = demandes.filter((d) => d.decision === "en_attente").length;
  const aRenouveler = licences.filter((l) => l.renouvelable).length;
  // Une séquence n'apparaît qu'une fois, même avec plusieurs licences.
  const sequences = [...new Map(actives.map((l) => [l.sequence_id, l])).values()];
  const aujourdhui = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(
    new Date(),
  );

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-narrow text-meta text-secondaire first-letter:uppercase">{aujourdhui}</p>
          <h1 className="mt-1 text-h1 font-semibold">Bonjour, {nom}</h1>
        </div>
        <LienBouton href="/recherche">
          <Search aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Trouver une séquence
        </LienBouton>
      </div>

      <section aria-label="Vue d'ensemble" className="grid overflow-hidden rounded-xl bg-surface sm:grid-cols-2 lg:grid-cols-4">
        <Chiffre
          qui="Licences"
          point="bg-succes"
          valeur={String(actives.length)}
          unite={actives.length > 1 ? "licences actives" : "licence active"}
          href="/mon-espace?onglet=licences"
        >
          {aRenouveler > 0
            ? `${aRenouveler} à renouveler`
            : actives.length > 1
              ? "prêtes à télécharger"
              : actives.length === 1
                ? "prête à télécharger"
                : "aucune pour l'instant"}
        </Chiffre>
        <Chiffre qui="Payé" point="bg-accent" valeur={formaterPrix(paye)} unite="au total" href="/mon-espace?onglet=factures">
          une facture par licence payante
        </Chiffre>
        <Chiffre
          qui="Éducation"
          point="bg-alerte"
          valeur={String(enCours)}
          unite={enCours > 1 ? "demandes éducation en cours" : "demande éducation en cours"}
          href="/mon-espace?onglet=demandes"
        >
          gratuite, valable un an
        </Chiffre>
        <Chiffre qui="Favoris" point="bg-attenue" valeur={String(favoris)} unite="séquences gardées" href="/mon-espace?onglet=favoris" fin>
          pour y revenir plus tard
        </Chiffre>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(300px,1fr)]">
        <section aria-labelledby="titre-sequences" className="rounded-xl bg-surface p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="titre-sequences" className="text-h3 font-semibold">
              Vos séquences sous licence
            </h2>
            {sequences.length > 0 && (
              <Link href="/mon-espace?onglet=licences" className="text-petit text-encre underline underline-offset-4">
                Toutes mes licences
              </Link>
            )}
          </div>
          {sequences.length > 0 ? (
            <ul aria-label="Vos séquences sous licence" className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3">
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
                          Pas d&apos;aperçu
                        </span>
                      )}
                    </span>
                    <span className="mt-2 block truncate text-petit font-medium text-encre group-hover:underline">
                      {l.sequence_titre ?? "Séquence"}
                    </span>
                    <span className="block truncate font-narrow text-legende text-secondaire">
                      {[LIBELLES_USAGE[l.usage] ?? l.usage, l.archiveur].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-corps text-secondaire">
              Cherchez une scène avec vos mots : chaque licence obtenue apparaît ici.
            </p>
          )}
        </section>

        <section aria-labelledby="titre-partage" className="rounded-xl bg-surface p-6">
          <h2 id="titre-partage" className="text-h3 font-semibold">
            Où va votre argent
          </h2>
          {paye > 0 ? (
            <>
              <p className="mt-2 text-petit text-secondaire">
                Sur vos {formaterPrix(paye)}, <span className="font-medium text-encre">{formaterPrix(archiveurs)}</span> sont
                allés aux archiveurs qui ont filmé et conservé ces images.
              </p>
              <div className="mt-4">
                <BarrePartage
                  libelle={`Partage de vos achats : ${formaterPrix(archiveurs)} aux archiveurs, ${formaterPrix(paye - archiveurs)} à Eterna`}
                  parts={[
                    { libelle: "70 % archiveurs", valeur: archiveurs, texte: formaterPrix(archiveurs), principale: true },
                    { libelle: "30 % Eterna", valeur: paye - archiveurs, texte: formaterPrix(paye - archiveurs) },
                  ]}
                />
              </div>
            </>
          ) : (
            <p className="mt-2 text-petit text-secondaire">
              Chaque licence payante est partagée : 70 % pour l&apos;archiveur, 30 % pour Eterna.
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
