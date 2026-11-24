"use client";

import {
  ArrowRight,
  Check,
  Film,
  Landmark,
  PenLine,
  RotateCcw,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { classesBouton, LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import {
  Anneau,
  BarrePartage,
  cumulParJour,
  HistogrammeJours,
} from "@/components/Graphiques";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { separerMessage } from "@/lib/messages";
import { useFormats } from "@/lib/formats";
import { useTextesRevenus, type RevenusArchiveur } from "@/lib/revenus";
import { urlEtape, useNomEtape, type EtapeVerification } from "@/lib/verification";

export type Resume = {
  secondes_archives: number;
  secondes_archives_semaine: number;
  sequences_publiees: number;
  sequences_publiees_semaine: number;
  sequences_a_verifier: number;
  revenus_mois_millimes: number;
  part_archiveur_pourcent: number;
};

type Archive = {
  id: string;
  titre: string;
  annee: number | null;
  lieu: string | null;
  langues: string[];
  statut: string;
  duree_s: number | null;
};

type SequenceAVerifier = {
  id: string;
  numero: number;
  titre: string | null;
  debut_s: number;
  fin_s: number;
  statut?: string;
  vignette?: string | null;
};

type EtapePreparation = {
  etape?: string;
  libelle?: string;
  statut: string;
  message: string | null;
};

type EnPreparation = {
  archive: Archive;
  progression: number;
  etapes: EtapePreparation[];
  echec: string | null;
};
type AVerifier = {
  archive: Archive;
  sequences: SequenceAVerifier[];
  etapes: EtapeVerification[];
};

type Donnees = {
  /** Le représentant qu'on salue, et l'organisation qu'il représente (si elle est connue). */
  nom: string;
  organisation: string | null;
  verification: string;
  resume: Resume;
  archives: Archive[];
  enPreparation: EnPreparation[];
  aVerifier: AVerifier[];
  revenus: RevenusArchiveur | null;
};

type Etat =
  | { etat: "chargement" }
  | { etat: "pret"; donnees: Donnees }
  | { etat: "erreur"; message: string };

/** 82 s → « 01:22 » : chiffres seuls, lisibles dans toutes les langues. */
function horodatage(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** C1 · Le parcours (l'IA prépare, vous vérifiez, publiées), les archives à vérifier, les revenus. */
export function TableauDeBordClient() {
  const t = useTranslations("tableau_archiveur");
  const f = useFormats();
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    (async () => {
      const [moi, resume, archives] = await Promise.all([
        api.lire<{
          nom: string;
          organisation: string | null;
          statut_verification?: string;
        }>("/comptes/moi"),
        api.lire<Resume>("/archiveur/resume"),
        api.lire<Archive[]>("/archives"),
      ]);
      // Les revenus et le fil d'étapes enrichissent l'écran ; s'ils manquent, le reste s'affiche.
      const [revenus, enPreparation, aVerifier] = await Promise.all([
        api.lire<RevenusArchiveur>("/archiveur/revenus").catch(() => null),
        Promise.all(
          archives
            .filter((a) => a.statut === "en_preparation")
            .map(async (archive) => {
              const p = await api.lire<{
                progression: number;
                etapes?: EtapePreparation[];
              }>(`/archives/${archive.id}/preparation`);
              const etapes = p.etapes ?? [];
              const echouee = etapes.find((e) => e.statut === "echouee");
              // Phrase lisible seulement ; le détail technique est sur la page de préparation.
              const echec = echouee
                ? separerMessage(echouee.message ?? t("etape_echouee")).resume
                : null;
              return { archive, progression: p.progression, etapes, echec };
            }),
        ),
        Promise.all(
          archives
            .filter((a) => a.statut === "a_verifier")
            .map(async (archive) => {
              const [sequences, verification] = await Promise.all([
                api.lire<SequenceAVerifier[]>(
                  `/archives/${archive.id}/sequences`,
                ),
                api
                  .lire<{ etapes: EtapeVerification[] }>(
                    `/archives/${archive.id}/verification`,
                  )
                  .catch(() => null),
              ]);
              return { archive, sequences, etapes: verification?.etapes ?? [] };
            }),
        ),
      ]);
      return {
        nom: moi.nom,
        organisation: moi.organisation,
        verification: moi.statut_verification ?? "verifie",
        resume,
        archives,
        enPreparation,
        aVerifier,
        revenus,
      };
    })()
      .then((donnees) => !annule && setEtat({ etat: "pret", donnees }))
      .catch((e: unknown) => {
        if (!annule)
          setEtat({
            etat: "erreur",
            message: e instanceof Error ? e.message : t("erreur_chargement"),
          });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` ne change pas pendant le chargement
  }, [essai]);

  const aujourdhui = f.date(new Date(), { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-narrow text-meta text-secondaire first-letter:uppercase">
            {aujourdhui}
            {etat.etat === "pret" && etat.donnees.organisation
              ? ` · ${etat.donnees.organisation}`
              : ""}
          </p>
          <h1 className="mt-1 text-h1 font-semibold">
            {etat.etat === "pret" ? t("bonjour_nom", { nom: etat.donnees.nom }) : t("bonjour")}
          </h1>
        </div>
        <LienBouton href="/archiveur/deposer">{t("deposer")}</LienBouton>
      </div>

      {etat.etat === "chargement" && (
        <div
          role="status"
          aria-label={t("chargement")}
          className="flex flex-col gap-6"
        >
          <div className="h-44 rounded-xl bg-surface" />
          <div className="grid gap-6 lg:grid-cols-[1.85fr_1fr]">
            <div className="h-96 rounded-xl bg-surface" />
            <div className="h-96 rounded-xl bg-surface" />
          </div>
        </div>
      )}
      {etat.etat === "erreur" && (
        <EtatEcran
          etat="erreur"
          message={etat.message}
          reessayer={() => setEssai((n) => n + 1)}
        />
      )}
      {etat.etat === "pret" && <Contenu donnees={etat.donnees} />}
    </div>
  );
}

function Contenu({ donnees }: { donnees: Donnees }) {
  const t = useTranslations("tableau_archiveur");
  const f = useFormats();
  const {
    resume: r,
    archives,
    enPreparation,
    aVerifier,
    verification,
    revenus,
  } = donnees;
  const vignettes = aVerifier.flatMap((a) =>
    a.sequences.map((s) => s.vignette).filter(Boolean),
  ) as string[];
  return (
    <>
      {verification !== "verifie" && (
        <div
          role="status"
          className="rounded-xl border border-bordure bg-surface p-5"
        >
          <p className="text-corps font-medium text-encre">
            {verification === "refuse" ? t("compte.refuse") : t("compte.en_cours")}
          </p>
          <p className="mt-1 text-petit text-secondaire">
            {t("compte.aide")}{" "}
            <Link
              href="/archiveur/parametres#verification"
              className="text-encre underline"
            >
              {verification === "refuse" ? t("compte.voir_motif") : t("compte.envoyer")}
            </Link>
          </p>
        </div>
      )}

      {/* Le parcours d'une archive : qui agit à chaque étape (l'IA, vous, puis la publication). */}
      <section
        aria-label={t("parcours.aria")}
        className="grid overflow-hidden rounded-xl bg-surface sm:grid-cols-2 lg:grid-cols-4"
      >
        <Etape
          qui={t("parcours.archives.qui")}
          point="bg-attenue"
          valeur={f.heures(r.secondes_archives)}
          unite={t("parcours.archives.unite", { n: archives.length })}
        >
          <p className="text-petit text-secondaire">
            {r.secondes_archives_semaine
              ? t("parcours.archives.semaine", { duree: f.heures(r.secondes_archives_semaine) })
              : t("parcours.archives.rien")}
          </p>
          <Pile images={vignettes} />
        </Etape>
        <Etape
          qui={t("parcours.ia.qui")}
          point="bg-alerte"
          valeur={f.nombre(enPreparation.length)}
          unite={t("parcours.ia.unite", { n: enPreparation.length })}
          href="#en-preparation"
        >
          {enPreparation.length > 0 ? (
            <div
              aria-hidden="true"
              className="mt-auto h-1.5 overflow-hidden rounded-full bg-sureleve"
            >
              <div
                className={cx(
                  "h-full rounded-full",
                  enPreparation.some((p) => p.echec)
                    ? "bg-erreur"
                    : "bg-alerte",
                )}
                style={{
                  width: `${Math.round(enPreparation.reduce((s, p) => s + p.progression, 0) / enPreparation.length)}%`,
                }}
              />
            </div>
          ) : (
            <p className="text-petit text-secondaire">
              {t("parcours.ia.aide")}
            </p>
          )}
        </Etape>
        <Etape
          qui={t("parcours.vous.qui")}
          point="bg-accent"
          valeur={f.nombre(r.sequences_a_verifier)}
          unite={t("parcours.vous.unite", { n: r.sequences_a_verifier })}
          href="#a-verifier"
        >
          <p className="text-petit text-secondaire">
            {t("parcours.vous.aide", { n: aVerifier.length })}
          </p>
        </Etape>
        <Etape
          qui={t("parcours.publiees.qui")}
          point="bg-succes"
          valeur={f.nombre(r.sequences_publiees)}
          unite={t("parcours.publiees.unite", { n: r.sequences_publiees })}
          fin
        >
          <p className="text-petit text-secondaire">
            {t("parcours.publiees.semaine", { n: r.sequences_publiees_semaine })}
          </p>
        </Etape>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.85fr)_minmax(300px,1fr)]">
        <AVerifierPanneau aVerifier={aVerifier} />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-1">
          <Revenus resume={r} revenus={revenus} />
          <Preparation enPreparation={enPreparation} />
        </div>
      </div>
    </>
  );
}

function Etape({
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
  href?: string;
  fin?: boolean;
  children: React.ReactNode;
}) {
  const contenu = (
    <>
      <span className="flex items-center gap-2 font-narrow text-meta text-secondaire">
        <span aria-hidden="true" className={cx("size-2 rounded-full", point)} />
        {qui}
      </span>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-h1 font-semibold">{valeur}</span>
        <span className="font-narrow text-meta text-secondaire">{unite}</span>
      </p>
      {children}
      {!fin && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 -end-3.5 z-10 hidden size-7 -translate-y-1/2 place-items-center rounded-full border border-bordure bg-surface text-secondaire lg:grid"
        >
          <ArrowRight className="rtl:-scale-x-100 size-3.5" strokeWidth={1.75} />
        </span>
      )}
    </>
  );
  const classes =
    "relative flex min-h-40 flex-col gap-3 border-bordure p-6 max-sm:[&:not(:first-child)]:border-t sm:max-lg:[&:nth-child(n+3)]:border-t sm:max-lg:[&:nth-child(even)]:border-s lg:[&:not(:first-child)]:border-s";
  return href ? (
    <Link
      href={href}
      className={cx(classes, "transition-colors hover:bg-sureleve/50")}
    >
      {contenu}
    </Link>
  ) : (
    <div className={classes}>{contenu}</div>
  );
}

/** Quelques vignettes empilées : un aperçu de ce qui attend, rien de plus. */
function Pile({ images }: { images: string[] }) {
  if (images.length === 0) return null;
  return (
    <span aria-hidden="true" className="mt-auto flex">
      {images.slice(0, 4).map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
        <img
          key={src}
          src={src}
          alt=""
          className={cx(
            "h-11 w-16 rounded-md border-2 border-surface object-cover shadow-sm",
            i > 0 && "-ms-5",
          )}
        />
      ))}
    </span>
  );
}

function AVerifierPanneau({ aVerifier }: { aVerifier: AVerifier[] }) {
  const t = useTranslations("tableau_archiveur");
  return (
    <section
      id="a-verifier"
      aria-labelledby="titre-a-verifier"
      className="scroll-mt-24 rounded-xl bg-surface p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titre-a-verifier" className="text-h3 font-semibold">
          {t("a_verifier.titre")}
        </h2>
        <p className="text-petit text-secondaire">{t("a_verifier.aide")}</p>
      </div>
      {aVerifier.length === 0 ? (
        <p className="mt-3 text-corps text-secondaire">
          {t("a_verifier.vide")}
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {aVerifier.map((a) => (
            <CarteArchive key={a.archive.id} {...a} />
          ))}
        </div>
      )}
    </section>
  );
}

/** Une archive à vérifier : son fil d'étapes, sa pellicule de séquences et la prochaine action. */
function CarteArchive({ archive: a, sequences, etapes }: AVerifier) {
  const t = useTranslations("tableau_archiveur");
  const f = useFormats();
  const nomEtape = useNomEtape();
  const requises = etapes.filter((e) => e.requise);
  const faites = requises.filter((e) => e.validee).length;
  const suivante = requises.find((e) => !e.validee);
  const bloquees = sequences.filter((s) => s.statut === "bloquee").length;
  const tout = requises.length > 0 && !suivante;
  const meta = [
    a.annee,
    a.lieu,
    f.liste(a.langues.map((l) => f.langue(l))),
    a.duree_s ? f.dureeLongue(a.duree_s) : null,
    t("carte.sequences", { n: sequences.length }),
  ].filter(Boolean);
  return (
    <article className="rounded-xl bg-fond p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-corps-large font-semibold">{a.titre}</h3>
          <p className="font-narrow text-meta text-secondaire">
            {meta.join(" · ")}
          </p>
        </div>
        {requises.length > 0 && (
          <span className="flex items-center gap-2.5">
            <span className="text-petit text-secondaire">
              {t("carte.etapes", { faites, total: requises.length })}
            </span>
            <Anneau
              fait={faites}
              total={requises.length}
              libelle={t("carte.etapes_validees", { faites, total: requises.length })}
            />
          </span>
        )}
      </div>

      {requises.length > 0 && (
        <ol
          aria-label={t("carte.etapes_aria")}
          className="mt-3 flex flex-wrap gap-1.5"
        >
          {requises.map((e) => (
            <li
              key={e.etape}
              className={cx(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-narrow text-legende",
                e.validee
                  ? "border-transparent bg-succes/12 text-succes"
                  : e === suivante
                    ? "border-accent text-accent"
                    : "border-bordure text-secondaire",
              )}
            >
              {e.validee && (
                <Check
                  aria-hidden="true"
                  className="size-3.5"
                  strokeWidth={2}
                />
              )}
              {nomEtape.verification(e)}
              <span className="sr-only">
                {e.validee
                  ? t("carte.etape_validee")
                  : e === suivante
                    ? t("carte.etape_suivante")
                    : t("carte.etape_a_faire")}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* La pellicule : chaque séquence proposée par l'IA, avec son image et son timecode. */}
      <ul
        aria-label={t("carte.pellicule", { titre: a.titre })}
        className="mt-4 flex w-fit max-w-full gap-1.5 overflow-x-auto rounded-lg bg-ecran px-2.5 py-3"
      >
        {sequences.map((s) => (
          <li key={s.id} className="shrink-0">
            <Link
              href={`/archiveur/archives/${a.id}/verifier/sequences`}
              className="group relative block aspect-[16/10] w-32 overflow-hidden rounded-sm bg-[#1c1c1c] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sur-ecran"
            >
              {s.vignette ? (
                // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
                <img
                  src={s.vignette}
                  alt=""
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : s.statut !== "bloquee" ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 grid place-items-center font-narrow text-legende text-sur-ecran/70"
                >
                  {t("carte.pas_apercu")}
                </span>
              ) : null}
              <span
                aria-hidden="true"
                className="absolute top-1 end-1 rounded-sm bg-[#000]/60 px-1 font-narrow text-[11px] leading-4 text-sur-ecran"
              >
                {s.numero}
              </span>
              <span
                aria-hidden="true"
                className="absolute bottom-1 start-1 rounded-sm bg-[#000]/70 px-1 font-narrow text-[11px] leading-4 text-sur-ecran"
              >
                {horodatage(s.debut_s)}
              </span>
              {s.statut === "bloquee" && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 grid place-items-center bg-[#000]/60 font-narrow text-petit text-[#ffb4ab]"
                >
                  {t("carte.bloquee")}
                </span>
              )}
              <span className="sr-only">
                {t("carte.sequence_sr", {
                  titre: s.titre ?? t("carte.sequence_numero", { numero: s.numero }),
                  debut: horodatage(s.debut_s),
                  duree: f.duree(s.fin_s - s.debut_s),
                  bloquee: s.statut === "bloquee" ? "oui" : "non",
                })}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {bloquees > 0 ? (
          <Badge etat="bloque">{t("carte.bloquees", { n: bloquees })}</Badge>
        ) : (
          <Badge etat="non-relu">{tout ? t("carte.prete") : t("carte.non_relu")}</Badge>
        )}
        {tout ? (
          <LienBouton href={urlEtape(a.id, "signature")} taille="petit">
            <PenLine aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("carte.signer")}
          </LienBouton>
        ) : (
          <LienBouton
            href={urlEtape(a.id, suivante?.etape ?? "sequences")}
            taille="petit"
            variante={faites ? "primaire" : "secondaire"}
          >
            {faites ? t("carte.continuer") : t("carte.verifier")}
            <span className="sr-only">{t("carte.pour_sr", { titre: a.titre })}</span>
            <ArrowRight
              aria-hidden="true"
              className="rtl:-scale-x-100 size-4"
              strokeWidth={1.75}
            />
          </LienBouton>
        )}
      </div>
    </article>
  );
}

/** Revenus du mois, partage 70 / 30 visible (règle 11), courbe des 30 derniers jours. */
function Revenus({
  resume: r,
  revenus,
}: {
  resume: Resume;
  revenus: RevenusArchiveur | null;
}) {
  const t = useTranslations("tableau_archiveur");
  const f = useFormats();
  const tr = useTextesRevenus();
  const lignes = revenus?.lignes ?? [];
  const debutMois = new Date();
  debutMois.setUTCDate(1);
  debutMois.setUTCHours(0, 0, 0, 0);
  const duMois = lignes.filter((l) => new Date(l.date) >= debutMois);
  const vendu = duMois.reduce((s, l) => s + l.prix_millimes, 0);
  const partEterna = duMois.reduce((s, l) => s + l.part_eterna_millimes, 0);
  const jours = cumulParJour(
    lignes,
    (l) => l.date,
    (l) => l.part_archiveur_millimes,
  );
  const mois = f.date(new Date(), { month: "long" });
  return (
    <section
      aria-labelledby="titre-revenus"
      className="rounded-xl bg-surface p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titre-revenus" className="text-h3 font-semibold">
          {t("revenus.titre", { mois })}
        </h2>
        <Link
          href="/archiveur/revenus"
          className="text-petit font-medium text-encre underline underline-offset-4 hover:no-underline"
        >
          {t("revenus.detail")}
        </Link>
      </div>
      <p className="mt-3 text-h1 font-semibold">
        {f.prix(r.revenus_mois_millimes)}
      </p>
      <p className="text-petit text-secondaire">
        {t("revenus.part", { pourcent: r.part_archiveur_pourcent })}
      </p>
      {vendu > 0 && (
        <div className="mt-5">
          <BarrePartage
            libelle={t("revenus.barre", { total: f.prix(vendu), pourcent: r.part_archiveur_pourcent })}
            parts={[
              {
                libelle: t("revenus.part_vous", { pourcent: r.part_archiveur_pourcent }),
                valeur: vendu - partEterna,
                texte: f.prix(vendu - partEterna),
                principale: true,
              },
              {
                libelle: t("revenus.part_eterna", { pourcent: 100 - r.part_archiveur_pourcent }),
                valeur: partEterna,
                texte: f.prix(partEterna),
              },
            ]}
          />
        </div>
      )}
      {lignes.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-petit font-medium text-encre">
            {t("revenus.trente_jours")}
          </p>
          <HistogrammeJours
            jours={jours}
            formater={f.prix}
            libelle={t("revenus.histogramme")}
          />
        </div>
      )}
      {revenus && (
        <p className="mt-5 flex items-center gap-2.5 rounded-lg bg-fond px-3.5 py-3 text-petit text-encre">
          <Landmark
            aria-hidden="true"
            className="size-4 shrink-0 text-secondaire"
            strokeWidth={1.75}
          />
          <span>
            {t.rich("revenus.prochain_virement", {
              date: tr.prochainVirement(revenus.prochain_virement_date),
              fort: (texte) => <span className="font-medium">{texte}</span>,
            })}
          </span>
        </p>
      )}
      {lignes.length > 0 && (
        <ul className="mt-4 flex flex-col">
          {lignes.slice(0, 3).map((l) => (
            <li
              key={l.id}
              className="flex items-center gap-3 border-t border-bordure py-2.5 first:border-t-0"
            >
              <span className="grid h-9 w-14 shrink-0 place-items-center overflow-hidden rounded bg-sureleve">
                {l.vignette_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- lien signé MinIO, durée courte
                  <img
                    src={l.vignette_url}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <Film
                    aria-hidden="true"
                    className="size-4 text-attenue"
                    strokeWidth={1.5}
                  />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-petit font-medium text-encre">
                  {l.sequence_titre}
                </span>
                <span className="font-narrow text-legende text-secondaire">
                  {tr.dateCourte(l.date)} · {tr.usage(l.usage)}
                </span>
              </span>
              <span className="text-end text-petit font-medium text-encre">
                {f.prix(l.part_archiveur_millimes)}
                <span className="block font-narrow text-legende font-normal text-secondaire">
                  {l.prix_millimes
                    ? t("revenus.sur", { prix: f.prix(l.prix_millimes) })
                    : t("revenus.gratuit")}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ce que l'IA prépare : les étapes une à une ; celle en échec se relance d'ici. */
function Preparation({ enPreparation }: { enPreparation: EnPreparation[] }) {
  const t = useTranslations("tableau_archiveur");
  const f = useFormats();
  const nomEtape = useNomEtape();
  return (
    <section
      id="en-preparation"
      aria-labelledby="titre-preparation"
      className="scroll-mt-24 rounded-xl bg-surface p-6"
    >
      <h2 id="titre-preparation" className="text-h3 font-semibold">
        {t("preparation.titre")}
      </h2>
      {enPreparation.length === 0 ? (
        <p className="mt-3 text-corps text-secondaire">
          {t("preparation.vide")}
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-bordure">
          {enPreparation.map(({ archive: a, progression, etapes, echec }) => (
            <li key={a.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <Link
                  href={`/archiveur/archives/${a.id}/preparation`}
                  className="text-corps font-medium hover:underline"
                >
                  {a.titre}
                </Link>
                {!echec && (
                  <span className="text-petit text-alerte">
                    {t("preparation.progression", { pourcent: progression })}
                  </span>
                )}
              </div>
              <p className="font-narrow text-meta text-secondaire">
                {[
                  a.duree_s ? f.dureeLongue(a.duree_s) : null,
                  f.liste(a.langues.map((l) => f.langue(l))),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div
                role="progressbar"
                aria-label={t("preparation.aria", { titre: a.titre })}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progression}
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-fond"
              >
                <div
                  className={cx("h-full", echec ? "bg-erreur" : "bg-encre")}
                  style={{ width: `${progression}%` }}
                />
              </div>
              <ol className="mt-3 flex flex-col gap-2 text-petit">
                {etapes
                  .filter((e) => e.libelle || e.statut === "echouee")
                  .map((e, i) => (
                    <li
                      key={e.etape ?? i}
                      className={cx(
                        "flex items-center gap-2",
                        e.statut === "echouee"
                          ? "font-medium text-erreur"
                          : e.statut === "terminee"
                            ? "text-secondaire"
                            : "text-encre",
                      )}
                    >
                      <Point statut={e.statut} />
                      {e.statut === "echouee" ? echec : nomEtape.preparation(e)}
                    </li>
                  ))}
                <li className="flex items-center gap-2 text-secondaire">
                  <span className="grid size-5 place-items-center rounded-full bg-sureleve">
                    <User
                      aria-hidden="true"
                      className="size-3"
                      strokeWidth={2}
                    />
                  </span>
                  {t("preparation.par_vous")}
                </li>
              </ol>
              {echec && (
                <Link
                  href={`/archiveur/archives/${a.id}/preparation`}
                  className={cx(classesBouton("secondaire", "petit"), "mt-4")}
                >
                  <RotateCcw
                    aria-hidden="true"
                    className="size-4"
                    strokeWidth={1.75}
                  />
                  {t("preparation.interrompue")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Point({ statut }: { statut: string }) {
  const Icone = statut === "terminee" ? Check : statut === "echouee" ? X : null;
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid size-5 shrink-0 place-items-center rounded-full",
        statut === "terminee"
          ? "bg-succes/15 text-succes"
          : statut === "echouee"
            ? "bg-erreur/15 text-erreur"
            : "bg-sureleve",
        statut === "en_cours" &&
          "animate-pulse bg-alerte/25 motion-reduce:animate-none",
      )}
    >
      {Icone && <Icone className="size-3" strokeWidth={2.25} />}
    </span>
  );
}
