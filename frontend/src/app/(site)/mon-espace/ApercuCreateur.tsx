"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { LienBouton } from "@/components/Bouton";
import { BarrePartage } from "@/components/Graphiques";
import { cx } from "@/lib/classes";
import {
  LIBELLES_USAGE,
  type DemandeEducation,
  type Licence,
} from "@/lib/licences";
import { formaterPrix } from "@/lib/recherche";

/**
 * B8 · Vue d'ensemble du créateur, en tête de « Mon espace » : ce qu'il a obtenu, ce qu'il a
 * payé et la part reversée aux archiveurs (règle 11, visible des deux côtés), puis la pellicule
 * de ses séquences. Un bandeau « écran » sombre, comme la salle de l'accueil.
 */
export function ApercuCreateur({
  licences,
  demandes,
}: {
  licences: Licence[];
  demandes: DemandeEducation[];
}) {
  const actives = licences.filter((l) => l.statut === "active");
  const paye = licences.reduce((s, l) => s + l.prix_millimes, 0);
  const archiveurs = licences.reduce(
    (s, l) => s + l.part_archiveur_millimes,
    0,
  );
  const enCours = demandes.filter((d) => d.decision === "en_attente").length;
  // Une séquence n'apparaît qu'une fois dans la pellicule, même avec plusieurs licences.
  const sequences = [
    ...new Map(actives.map((l) => [l.sequence_id, l])).values(),
  ];

  return (
    <section
      aria-labelledby="titre-apercu"
      className="zone-sombre bg-ecran text-encre"
    >
      <div className="mx-auto grid max-w-[1440px] gap-10 px-6 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:px-16">
        <div className="flex flex-col gap-7">
          <h2 id="titre-apercu" className="sr-only">
            Vue d&apos;ensemble
          </h2>
          <dl className="grid grid-cols-3 gap-4">
            <Chiffre
              libelle={
                actives.length > 1 ? "licences actives" : "licence active"
              }
              valeur={String(actives.length)}
            />
            <Chiffre libelle="payés au total" valeur={formaterPrix(paye)} />
            <Chiffre
              libelle={
                enCours > 1
                  ? "demandes éducation en cours"
                  : "demande éducation en cours"
              }
              valeur={String(enCours)}
            />
          </dl>
          {paye > 0 && (
            <div className="rounded-xl bg-[#ffffff]/[0.06] p-5">
              <p className="mb-3 text-petit text-sur-ecran">
                Sur vos {formaterPrix(paye)},{" "}
                <span className="font-medium">{formaterPrix(archiveurs)}</span>{" "}
                sont allés aux archiveurs qui ont filmé et conservé ces images.
              </p>
              <div>
                <BarrePartage
                  libelle={`Partage de vos achats : ${formaterPrix(archiveurs)} aux archiveurs, ${formaterPrix(paye - archiveurs)} à Eterna`}
                  parts={[
                    {
                      libelle: "70 % archiveurs",
                      valeur: archiveurs,
                      texte: formaterPrix(archiveurs),
                      principale: true,
                    },
                    {
                      libelle: "30 % Eterna",
                      valeur: paye - archiveurs,
                      texte: formaterPrix(paye - archiveurs),
                    },
                  ]}
                />
              </div>
            </div>
          )}
          <LienBouton href="/recherche" className="self-start">
            <Search aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Trouver une séquence
          </LienBouton>
        </div>

        <div className="min-w-0">
          <p className="mb-3 font-narrow text-meta text-sur-ecran/75">
            {sequences.length > 0
              ? "Vos séquences sous licence"
              : "Vos séquences apparaîtront ici"}
          </p>
          {/* La pellicule : perforations en haut et en bas, une image par séquence. */}
          <div className="relative rounded-lg bg-[#111] px-3 py-5">
            <Perforations className="top-1.5" />
            <Perforations className="bottom-1.5" />
            {sequences.length > 0 ? (
              <ul
                aria-label="Vos séquences sous licence"
                className="flex gap-2 overflow-x-auto"
              >
                {sequences.map((l) => (
                  <li key={l.sequence_id} className="w-44 shrink-0">
                    <Link
                      href={`/sequences/${l.sequence_id}`}
                      className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sur-ecran"
                    >
                      <span className="relative block aspect-video overflow-hidden rounded-sm bg-[#262626]">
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
                            className="absolute inset-0 grid place-items-center font-narrow text-legende text-sur-ecran/60"
                          >
                            Pas d&apos;aperçu
                          </span>
                        )}
                        <span className="absolute bottom-1 left-1 rounded-sm bg-[#000]/70 px-1.5 font-narrow text-[11px] leading-4 text-sur-ecran">
                          {LIBELLES_USAGE[l.usage] ?? l.usage}
                        </span>
                      </span>
                      <span className="mt-2 block truncate text-petit text-sur-ecran group-hover:underline">
                        {l.sequence_titre ?? "Séquence"}
                      </span>
                      {l.archiveur && (
                        <span className="block truncate font-narrow text-legende text-sur-ecran/70">
                          {l.archiveur}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-petit text-sur-ecran/80">
                Cherchez une scène avec vos mots : chaque licence obtenue
                s&apos;ajoute à cette pellicule.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Chiffre({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <div className="flex flex-col-reverse gap-1">
      <dt className="font-narrow text-meta text-sur-ecran/75">{libelle}</dt>
      <dd className="text-h1 font-semibold">{valeur}</dd>
    </div>
  );
}

function Perforations({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "pointer-events-none absolute inset-x-3 h-1.5 rounded-[1px] bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.28)_0_8px,transparent_8px_18px)]",
        className,
      )}
    />
  );
}
