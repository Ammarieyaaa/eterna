"use client";

import { Check, Clock, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { api } from "@/lib/api";
import { separerMessage } from "@/lib/messages";
import { cx } from "@/lib/classes";
import { formaterPrix, nomLangue } from "@/lib/recherche";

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

type SequenceAVerifier = { id: string; numero: number; titre: string | null; debut_s: number; fin_s: number };

type Donnees = {
  organisation: string;
  verification: string;
  resume: Resume;
  enPreparation: Array<{ archive: Archive; progression: number; echec: string | null }>;
  aVerifier: Array<{ archive: Archive; sequences: SequenceAVerifier[] }>;
};

type Etat = { etat: "chargement" } | { etat: "pret"; donnees: Donnees } | { etat: "erreur"; message: string };

/** 3600 s → « 1 h » ; 5400 → « 1,5 h » ; 1800 → « 30 min ». */
export function heures(secondes: number): string {
  if (secondes < 3600) return `${Math.round(secondes / 60)} min`;
  const h = Math.round((secondes / 3600) * 10) / 10;
  return `${String(h).replace(".", ",")} h`;
}

/** 4320 s → « 1 h 12 min ». */
function duree(secondes: number | null): string {
  if (!secondes) return "";
  const total = Math.round(secondes);
  const h = Math.floor(total / 3600);
  const min = Math.floor((total % 3600) / 60);
  return h ? `${h} h ${String(min).padStart(2, "0")} min` : min ? `${min} min` : `${total} s`;
}

function horodatage(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** C1 · Indicateurs, archives en préparation et séquences prêtes à vérifier. */
export function TableauDeBordClient() {
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    (async () => {
      const [moi, resume, archives] = await Promise.all([
        api.lire<{ nom: string; organisation: string | null; statut_verification?: string }>("/comptes/moi"),
        api.lire<Resume>("/archiveur/resume"),
        api.lire<Archive[]>("/archives"),
      ]);
      const enPreparation = await Promise.all(
        archives
          .filter((a) => a.statut === "en_preparation")
          .map(async (archive) => {
            const p = await api.lire<{ progression: number; etapes: Array<{ statut: string; message: string | null }> }>(
              `/archives/${archive.id}/preparation`,
            );
            const echouee = (p.etapes ?? []).find((e) => e.statut === "echouee");
            // Phrase lisible seulement ; le détail technique est sur la page de préparation.
            const echec = echouee ? separerMessage(echouee.message ?? "Une étape a échoué.").resume : null;
            return { archive, progression: p.progression, echec };
          }),
      );
      const aVerifier = await Promise.all(
        archives
          .filter((a) => a.statut === "a_verifier")
          .map(async (archive) => ({
            archive,
            sequences: await api.lire<SequenceAVerifier[]>(`/archives/${archive.id}/sequences`),
          })),
      );
      return {
        organisation: moi.organisation ?? moi.nom,
        verification: moi.statut_verification ?? "verifie",
        resume,
        enPreparation,
        aVerifier,
      };
    })()
      .then((donnees) => !annule && setEtat({ etat: "pret", donnees }))
      .catch((e: unknown) => {
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [essai]);

  const aujourdhui = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-petit text-secondaire first-letter:uppercase">{aujourdhui}</p>
          <h1 className="mt-1 text-h1 font-semibold">
            Bonjour{etat.etat === "pret" ? `, ${etat.donnees.organisation}` : ""}
          </h1>
        </div>
        <LienBouton href="/archiveur/deposer">Déposer une archive</LienBouton>
      </div>

      {etat.etat === "chargement" && (
        <div role="status" aria-label="Chargement du tableau de bord" className="flex flex-col gap-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-xl bg-surface" />
            ))}
          </div>
          <div className="h-48 rounded-xl bg-surface" />
        </div>
      )}
      {etat.etat === "erreur" && <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />}
      {etat.etat === "pret" && <Contenu donnees={etat.donnees} />}
    </div>
  );
}

function Contenu({ donnees: { resume: r, enPreparation, aVerifier, verification } }: { donnees: Donnees }) {
  const sequencesAVerifier = aVerifier.flatMap(({ archive, sequences }) => sequences.map((s) => ({ archive, s })));
  return (
    <>
      {verification !== "verifie" && (
        <div role="status" className="rounded-xl border border-bordure bg-surface p-5">
          <p className="text-corps font-medium text-encre">
            {verification === "refuse" ? "La vérification de votre compte a été refusée." : "Votre compte est en cours de vérification."}
          </p>
          <p className="mt-1 text-petit text-secondaire">
            Vous pouvez déposer et préparer vos archives dès maintenant ; la publication sera possible une fois votre compte
            vérifié par l&apos;équipe Eterna.{" "}
            <Link href="/archiveur/parametres#verification" className="text-encre underline">
              {verification === "refuse" ? "Voir le motif et renvoyer un document" : "Envoyer un document"}
            </Link>
          </p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicateur
          libelle="Heures d'archives"
          valeur={heures(r.secondes_archives)}
          detail={r.secondes_archives_semaine ? `+${heures(r.secondes_archives_semaine)} cette semaine` : "rien de nouveau cette semaine"}
        />
        <Indicateur
          libelle="Séquences publiées"
          valeur={String(r.sequences_publiees)}
          detail={`dont ${r.sequences_publiees_semaine} cette semaine`}
        />
        <Indicateur libelle="Prêtes à vérifier" valeur={String(r.sequences_a_verifier)} detail="séquences à relire" />
        <Indicateur
          libelle="Revenus du mois"
          valeur={formaterPrix(r.revenus_mois_millimes)}
          detail={`${r.part_archiveur_pourcent} % de chaque licence`}
        />
      </div>

      <section aria-labelledby="titre-preparation" className="rounded-xl bg-surface p-6">
        <h2 id="titre-preparation" className="text-h3 font-semibold">
          En préparation
        </h2>
        {enPreparation.length === 0 ? (
          <p className="mt-3 text-corps text-secondaire">Aucune archive en préparation. Déposez-en une pour commencer.</p>
        ) : (
          <ul className="mt-2 divide-y divide-bordure-forte/40">
            {enPreparation.map(({ archive: a, progression, echec }) => (
              <li key={a.id} className="py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <Link href={`/archiveur/archives/${a.id}/preparation`} className="text-corps font-medium hover:underline">
                    {a.titre}
                    <span className="ml-3 text-petit font-normal text-secondaire">{duree(a.duree_s)}</span>
                  </Link>
                  {echec ? (
                    <Link href={`/archiveur/archives/${a.id}/preparation`} className="text-petit font-medium text-erreur underline">
                      Préparation interrompue : voir et relancer
                    </Link>
                  ) : (
                    <span className="text-petit text-alerte">En préparation, {progression} %</span>
                  )}
                </div>
                <div
                  role="progressbar"
                  aria-label={`Préparation de ${a.titre}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progression}
                  className="mt-3 h-1.5 overflow-hidden rounded-full bg-fond"
                >
                  <div className="h-full bg-encre" style={{ width: `${progression}%` }} />
                </div>
                <ol className="mt-3 flex flex-wrap gap-6 text-petit">
                  <li className="flex items-center gap-1.5 text-secondaire">
                    <Check aria-hidden="true" className="size-4 text-succes" strokeWidth={2} />
                    Reçue
                  </li>
                  <li className={cx("flex items-center gap-1.5 font-medium", echec ? "text-erreur" : "text-encre")}>
                    <Clock aria-hidden="true" className={cx("size-4", echec ? "text-erreur" : "text-alerte")} strokeWidth={1.75} />
                    {echec ? echec : "En préparation"}
                  </li>
                  <li className="flex items-center gap-1.5 text-secondaire">
                    <User aria-hidden="true" className="size-4" strokeWidth={1.75} />À vérifier par vous
                  </li>
                </ol>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-a-verifier" className="rounded-xl bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titre-a-verifier" className="text-h3 font-semibold">
            Prêtes à vérifier
          </h2>
          <p className="text-petit text-secondaire">Rien n&apos;est publié sans votre validation.</p>
        </div>
        {sequencesAVerifier.length === 0 ? (
          <p className="mt-3 text-corps text-secondaire">Rien à vérifier pour l&apos;instant.</p>
        ) : (
          <table className="mt-3 w-full text-left">
            <thead>
              <tr className="font-narrow text-meta text-secondaire">
                <th scope="col" className="py-2 pr-4 font-normal">Séquence</th>
                <th scope="col" className="py-2 pr-4 font-normal">Langue</th>
                <th scope="col" className="py-2 pr-4 font-normal">Durée</th>
                <th scope="col" className="py-2 pr-4 font-normal">Statut</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody>
              {sequencesAVerifier.map(({ archive: a, s }) => (
                <tr key={s.id} className="border-t border-bordure bg-fond">
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="rounded bg-encre px-1.5 py-0.5 font-narrow text-legende text-inverse">
                        {horodatage(s.debut_s)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-corps font-medium">{s.titre ?? `Séquence ${s.numero}`}</p>
                        <p className="text-petit text-secondaire">
                          {[a.titre, `à ${horodatage(s.debut_s)}`].join(", ")}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4 text-corps">{a.langues.map((l) => nomLangue(l) ?? l).join(", ") || "Non précisée"}</td>
                  <td className="py-3 pr-4 text-corps">{Math.round(s.fin_s - s.debut_s)} s</td>
                  <td className="py-3 pr-4">
                    <Badge etat="non-relu">Non relu</Badge>
                  </td>
                  <td className="py-3 pr-3 text-right">
                    <LienBouton
                      href={`/archiveur/archives/${a.id}/verifier/sequences`}
                      variante="secondaire"
                      taille="petit"
                    >
                      Vérifier<span className="sr-only"> : {s.titre ?? `séquence ${s.numero}`}</span>
                    </LienBouton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

function Indicateur({ libelle, valeur, detail }: { libelle: string; valeur: string; detail: string }) {
  return (
    <div className={cx("rounded-xl border border-bordure bg-surface p-6")}>
      <p className="font-narrow text-meta text-secondaire">{libelle}</p>
      <p className="mt-2 text-h1 font-semibold">{valeur}</p>
      <p className="mt-2 text-petit text-secondaire">{detail}</p>
    </div>
  );
}
