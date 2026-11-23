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
import { formaterPrix, nomLangue } from "@/lib/recherche";
import type { RevenusArchiveur } from "@/lib/revenus";
import { urlEtape, type EtapeVerification } from "@/lib/verification";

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

/** 3600 s → « 1 h » ; 5400 → « 1,5 h » ; 1800 → « 30 min ». */
export function heures(secondes: number): string {
  if (secondes < 3600) return `${Math.round(secondes / 60)} min`;
  const h = Math.round((secondes / 3600) * 10) / 10;
  return `${String(h).replace(".", ",")} h`;
}

/** 4320 s → « 1 h 12 min » ; 382 → « 6 min 22 s ». */
function duree(secondes: number | null): string {
  if (!secondes) return "";
  const total = Math.round(secondes);
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h} h ${String(min).padStart(2, "0")} min`;
  return min ? `${min} min ${String(s).padStart(2, "0")} s` : `${total} s`;
}

function horodatage(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

const USAGE: Record<string, string> = {
  documentaire: "Documentaire",
  reseaux: "Réseaux sociaux",
  education: "Éducation",
};
const JOUR = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** C1 · Le parcours (l'IA prépare, vous vérifiez, publiées), les archives à vérifier, les revenus. */
export function TableauDeBordClient() {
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
                ? separerMessage(echouee.message ?? "Une étape a échoué.")
                    .resume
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
            message: e instanceof Error ? e.message : "Le chargement a échoué.",
          });
      });
    return () => {
      annule = true;
    };
  }, [essai]);

  const aujourdhui = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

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
            Bonjour
            {etat.etat === "pret" ? `, ${etat.donnees.nom}` : ""}
          </h1>
        </div>
        <LienBouton href="/archiveur/deposer">Déposer une archive</LienBouton>
      </div>

      {etat.etat === "chargement" && (
        <div
          role="status"
          aria-label="Chargement du tableau de bord"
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
            {verification === "refuse"
              ? "La vérification de votre compte a été refusée."
              : "Votre compte est en cours de vérification."}
          </p>
          <p className="mt-1 text-petit text-secondaire">
            Vous pouvez déposer et préparer vos archives dès maintenant ; la
            publication sera possible une fois votre compte vérifié par
            l&apos;équipe Eterna.{" "}
            <Link
              href="/archiveur/parametres#verification"
              className="text-encre underline"
            >
              {verification === "refuse"
                ? "Voir le motif et renvoyer un document"
                : "Envoyer un document"}
            </Link>
          </p>
        </div>
      )}

      {/* Le parcours d'une archive : qui agit à chaque étape (l'IA, vous, puis la publication). */}
      <section
        aria-label="Où en sont vos archives"
        className="grid overflow-hidden rounded-xl bg-surface sm:grid-cols-2 lg:grid-cols-4"
      >
        <Etape
          qui="Vos archives"
          point="bg-attenue"
          valeur={heures(r.secondes_archives)}
          unite={`${archives.length} archive${archives.length > 1 ? "s" : ""}`}
        >
          <p className="text-petit text-secondaire">
            {r.secondes_archives_semaine
              ? `+${heures(r.secondes_archives_semaine)} cette semaine`
              : "rien de nouveau cette semaine"}
          </p>
          <Pile images={vignettes} />
        </Etape>
        <Etape
          qui="L'IA prépare"
          point="bg-alerte"
          valeur={String(enPreparation.length)}
          unite={
            enPreparation.length > 1
              ? "archives en préparation"
              : "archive en préparation"
          }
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
              Transcription, découpage et sous-titres
            </p>
          )}
        </Etape>
        <Etape
          qui="Vous vérifiez"
          point="bg-accent"
          valeur={String(r.sequences_a_verifier)}
          unite="séquences à relire"
          href="#a-verifier"
        >
          <p className="text-petit text-secondaire">
            {aVerifier.length} archive{aVerifier.length > 1 ? "s" : ""} en
            attente de votre validation
          </p>
        </Etape>
        <Etape
          qui="Publiées"
          point="bg-succes"
          valeur={String(r.sequences_publiees)}
          unite="séquences visibles"
          fin
        >
          <p className="text-petit text-secondaire">
            dont {r.sequences_publiees_semaine} cette semaine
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
    "relative flex min-h-40 flex-col gap-3 border-bordure p-6 max-sm:[&:not(:first-child)]:border-t sm:max-lg:[&:nth-child(n+3)]:border-t sm:max-lg:[&:nth-child(even)]:border-l lg:[&:not(:first-child)]:border-l";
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
  return (
    <section
      id="a-verifier"
      aria-labelledby="titre-a-verifier"
      className="scroll-mt-24 rounded-xl bg-surface p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="titre-a-verifier" className="text-h3 font-semibold">
          À vérifier
        </h2>
        <p className="text-petit text-secondaire">
          Rien n&apos;est publié sans votre validation.
        </p>
      </div>
      {aVerifier.length === 0 ? (
        <p className="mt-3 text-corps text-secondaire">
          Rien à vérifier pour l&apos;instant.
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
  const requises = etapes.filter((e) => e.requise);
  const faites = requises.filter((e) => e.validee).length;
  const suivante = requises.find((e) => !e.validee);
  const bloquees = sequences.filter((s) => s.statut === "bloquee").length;
  const tout = requises.length > 0 && !suivante;
  const meta = [
    a.annee,
    a.lieu,
    a.langues.map((l) => nomLangue(l) ?? l).join(", "),
    duree(a.duree_s),
    `${sequences.length} séquence${sequences.length > 1 ? "s" : ""}`,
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
              {faites} étape{faites > 1 ? "s" : ""} sur {requises.length}
            </span>
            <Anneau
              fait={faites}
              total={requises.length}
              libelle={`${faites} étapes validées sur ${requises.length}`}
            />
          </span>
        )}
      </div>

      {requises.length > 0 && (
        <ol
          aria-label="Étapes de la vérification"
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
              {e.libelle}
              <span className="sr-only">
                {e.validee
                  ? " : validée"
                  : e === suivante
                    ? " : prochaine étape"
                    : " : à faire"}
              </span>
            </li>
          ))}
        </ol>
      )}

      {/* La pellicule : chaque séquence proposée par l'IA, avec son image et son timecode. */}
      <ul
        aria-label={`Séquences de ${a.titre}`}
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
                  Pas d&apos;aperçu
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
                  Bloquée
                </span>
              )}
              <span className="sr-only">
                {s.titre ?? `Séquence ${s.numero}`}, à {horodatage(s.debut_s)},{" "}
                {Math.round(s.fin_s - s.debut_s)} s
                {s.statut === "bloquee" ? ", bloquée" : ", non relue"}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {bloquees > 0 ? (
          <Badge etat="bloque">
            {bloquees} séquence{bloquees > 1 ? "s" : ""} bloquée
            {bloquees > 1 ? "s" : ""} : accord manquant
          </Badge>
        ) : (
          <Badge etat="non-relu">{tout ? "Prête à signer" : "Non relu"}</Badge>
        )}
        {tout ? (
          <LienBouton href={urlEtape(a.id, "signature")} taille="petit">
            <PenLine aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Signer et publier
          </LienBouton>
        ) : (
          <LienBouton
            href={urlEtape(a.id, suivante?.etape ?? "sequences")}
            taille="petit"
            variante={faites ? "primaire" : "secondaire"}
          >
            {faites ? "Continuer la vérification" : "Vérifier"}
            <span className="sr-only"> : {a.titre}</span>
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
  const mois = new Intl.DateTimeFormat("fr-FR", { month: "long" }).format(
    new Date(),
  );
  return (
    <section
      aria-labelledby="titre-revenus"
      className="rounded-xl bg-surface p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titre-revenus" className="text-h3 font-semibold">
          Revenus de {mois}
        </h2>
        <Link
          href="/archiveur/revenus"
          className="text-petit font-medium text-encre underline underline-offset-4 hover:no-underline"
        >
          Détail
        </Link>
      </div>
      <p className="mt-3 text-h1 font-semibold">
        {formaterPrix(r.revenus_mois_millimes)}
      </p>
      <p className="text-petit text-secondaire">
        {r.part_archiveur_pourcent} % de chaque licence
      </p>
      {vendu > 0 && (
        <div className="mt-5">
          <BarrePartage
            libelle={`Partage des ${formaterPrix(vendu)} de licences du mois : ${r.part_archiveur_pourcent} % pour vous, le reste pour Eterna`}
            parts={[
              {
                libelle: `${r.part_archiveur_pourcent} % pour vous`,
                valeur: vendu - partEterna,
                texte: formaterPrix(vendu - partEterna),
                principale: true,
              },
              {
                libelle: `${100 - r.part_archiveur_pourcent} % Eterna`,
                valeur: partEterna,
                texte: formaterPrix(partEterna),
              },
            ]}
          />
        </div>
      )}
      {lignes.length > 0 && (
        <div className="mt-6">
          <p className="mb-3 text-petit font-medium text-encre">
            Vos revenus des 30 derniers jours
          </p>
          <HistogrammeJours
            jours={jours}
            formater={formaterPrix}
            libelle="Vos revenus par jour, sur les 30 derniers jours"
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
            Prochain virement le{" "}
            <span className="font-medium">
              {revenus.prochain_virement_texte}
            </span>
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
                  {JOUR.format(new Date(l.date))} · {USAGE[l.usage] ?? l.usage}
                </span>
              </span>
              <span className="text-end text-petit font-medium text-encre">
                {formaterPrix(l.part_archiveur_millimes)}
                <span className="block font-narrow text-legende font-normal text-secondaire">
                  {l.prix_millimes
                    ? `sur ${formaterPrix(l.prix_millimes)}`
                    : "gratuit"}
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
  return (
    <section
      id="en-preparation"
      aria-labelledby="titre-preparation"
      className="scroll-mt-24 rounded-xl bg-surface p-6"
    >
      <h2 id="titre-preparation" className="text-h3 font-semibold">
        En préparation
      </h2>
      {enPreparation.length === 0 ? (
        <p className="mt-3 text-corps text-secondaire">
          Aucune archive en préparation. Déposez-en une pour commencer.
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
                    En préparation, {progression} %
                  </span>
                )}
              </div>
              <p className="font-narrow text-meta text-secondaire">
                {[
                  duree(a.duree_s),
                  a.langues.map((l) => nomLangue(l) ?? l).join(", "),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div
                role="progressbar"
                aria-label={`Préparation de ${a.titre}`}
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
                      {e.statut === "echouee" ? echec : e.libelle}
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
                  À vérifier par vous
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
                  Préparation interrompue : voir et relancer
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
