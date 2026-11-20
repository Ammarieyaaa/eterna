"use client";

import { Download } from "lucide-react";
import { EnTeteParcours } from "@/components/EnTeteParcours";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { dateLongue, type Licence } from "@/lib/licences";
import { formaterDuree, nomLangue } from "@/lib/recherche";
import { MentionIA } from "@/components/MentionIA";
import { MENTIONS } from "@/lib/transparence";

type Qualite = "originale" | "1080p" | "720p";
type ModeSousTitres = "incrustes" | "fichier" | "sans";

export type Options = {
  sequence_titre: string | null;
  duree_s: number;
  qualites: Array<{
    qualite: Qualite;
    libelle: string;
    taille_estimee_octets: number | null;
  }>;
  sous_titres: { langues: string[]; modes: ModeSousTitres[] };
  marge_s: number;
  restauration_disponible: boolean;
  traitements_restauration?: string[];
};

/** Rafraîchissement du suivi de la préparation du fichier. */
export const INTERVALLE_SUIVI_MS = 2000;

const USAGES: Record<string, string> = {
  documentaire: "documentaire",
  reseaux: "réseaux sociaux",
  education: "éducation",
};

const AIDES: Record<Qualite, string> = {
  originale: "Le fichier exact de l'archiveur",
  "1080p": "Pour le montage et la diffusion",
  "720p": "Pour une mise en ligne rapide",
};

/** 640 000 000 → « environ 640 Mo » ; null → « taille inconnue ». */
export function taille(octets: number | null): string {
  if (!octets) return "taille inconnue";
  if (octets >= 1e9)
    return `environ ${String(Math.round(octets / 1e8) / 10).replace(".", ",")} Go`;
  return `environ ${Math.max(1, Math.round(octets / 1e6))} Mo`;
}

type Chargement =
  | { etat: "chargement" }
  | { etat: "pret"; licence: Licence; options: Options }
  | { etat: "refus"; message: string }
  | { etat: "erreur"; message: string };

type Preparation =
  | { etat: "repos" }
  | { etat: "en_cours" }
  | { etat: "pret"; liens: Record<string, string> }
  | { etat: "echec"; message: string };

/** B7 · Choix de la qualité, des sous-titres et de la durée, puis fichier préparé depuis l'original. */
export function PageTelechargementClient({ licenceId }: { licenceId: string }) {
  const [chargement, setChargement] = useState<Chargement>({
    etat: "chargement",
  });
  const [essai, setEssai] = useState(0);
  const [qualite, setQualite] = useState<Qualite>("1080p");
  const [mode, setMode] = useState<ModeSousTitres>("sans");
  const [langue, setLangue] = useState<string>("");
  const [marge, setMarge] = useState(false);
  const [restauree, setRestauree] = useState(false);
  const [preparation, setPreparation] = useState<Preparation>({
    etat: "repos",
  });
  const minuteur = useRef<number | undefined>(undefined);

  useEffect(() => {
    let annule = false;
    setChargement({ etat: "chargement" });
    Promise.all([
      api.lire<Licence>(`/licences/${licenceId}`),
      api.lire<Options>(`/licences/${licenceId}/telechargement/options`),
    ])
      .then(([licence, options]) => {
        if (annule) return;
        setChargement({ etat: "pret", licence, options });
        // L'API ne propose jamais plus que la qualité de l'original : si la HD n'est
        // pas proposée (source en 360p, par exemple), on part de la première qualité.
        setQualite((actuelle) =>
          options.qualites.some((q) => q.qualite === actuelle)
            ? actuelle
            : (options.qualites[0]?.qualite ?? "originale"),
        );
        const premiere = options.sous_titres.langues[0];
        if (premiere) {
          setLangue(premiere);
          setMode("incrustes");
        }
      })
      .catch((e: unknown) => {
        if (annule) return;
        if (e instanceof ErreurApi && e.code === "interdit")
          setChargement({ etat: "refus", message: e.message });
        else
          setChargement({
            etat: "erreur",
            message: e instanceof Error ? e.message : "Le chargement a échoué.",
          });
      });
    return () => {
      annule = true;
    };
  }, [licenceId, essai]);

  useEffect(() => () => window.clearTimeout(minuteur.current), []);

  async function telecharger() {
    setPreparation({ etat: "en_cours" });
    try {
      const { tache_id } = await api.creer<{ tache_id: string }>(
        `/licences/${licenceId}/telechargement`,
        {
          qualite,
          sous_titres: mode,
          langue: mode === "sans" ? null : langue,
          marge,
          restauree,
        },
      );
      const suivre = async () => {
        const suivi = await api.lire<{
          statut: string;
          liens?: Record<string, string>;
          message?: string;
        }>(`/licences/${licenceId}/telechargement/${tache_id}`);
        if (suivi.statut === "pret" && suivi.liens) {
          setPreparation({ etat: "pret", liens: suivi.liens });
          // Téléchargement automatique du fichier vidéo dès qu'il est prêt.
          if (suivi.liens.video) window.location.assign(suivi.liens.video);
        } else if (suivi.statut === "echec") {
          setPreparation({
            etat: "echec",
            message: suivi.message ?? "La préparation a échoué.",
          });
        } else {
          minuteur.current = window.setTimeout(
            () => void suivre().catch(echouer),
            INTERVALLE_SUIVI_MS,
          );
        }
      };
      await suivre();
    } catch (e) {
      echouer(e);
    }
  }

  function echouer(e: unknown) {
    setPreparation({
      etat: "echec",
      message: e instanceof Error ? e.message : "La préparation a échoué.",
    });
  }

  if (chargement.etat === "chargement") {
    return (
      <div
        role="status"
        aria-label="Chargement du téléchargement"
        className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16"
      >
        <div className="h-10 w-1/3 rounded bg-surface" />
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
          <div className="h-96 rounded-xl bg-surface" />
          <div className="h-72 rounded-xl bg-surface" />
        </div>
      </div>
    );
  }
  if (chargement.etat === "refus" || chargement.etat === "erreur") {
    return (
      <div className="mx-auto max-w-[720px] px-6 pt-16 pb-24">
        {chargement.etat === "refus" ? (
          <EtatEcran
            etat="vide"
            message={chargement.message}
            action={
              <Link
                href="/mon-espace?onglet=licences"
                className="text-petit text-encre underline"
              >
                Voir mes licences
              </Link>
            }
          />
        ) : (
          <EtatEcran
            etat="erreur"
            message={chargement.message}
            reessayer={() => setEssai((n) => n + 1)}
          />
        )}
      </div>
    );
  }

  const { licence, options } = chargement;
  const choisie = options.qualites.find((q) => q.qualite === qualite);
  const langues = options.sous_titres.langues;
  const dureeFichier = options.duree_s + (marge ? 2 * options.marge_s : 0);
  const enCours = preparation.etat === "en_cours";

  return (
    <div className="pb-24">
      <EnTeteParcours
        retour={{
          href: "/mon-espace?onglet=licences",
          libelle: "Mes licences",
        }}
        titre="Télécharger la vidéo"
        sequence={{
          titre: options.sequence_titre ?? "Séquence",
          detail: `licence ${(USAGES[licence.usage] ?? licence.usage).toLowerCase()}${licence.fin ? ` valable jusqu'au ${dateLongue(licence.fin)}` : ""}`,
          vignette: licence.vignette,
        }}
        etape={3}
      />
      <div className="mx-auto max-w-[1440px] px-6 lg:px-16">
        <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
          {/* Les choix sur un panneau, le récapitulatif à côté : deux blocs qu'on distingue d'un coup d'œil. */}
          <div className="flex min-w-0 flex-col gap-10 rounded-2xl border border-bordure bg-surface p-6 sm:p-8">
            <Groupe titre="Qualité">
              {options.qualites.map((q) => (
                <Choix
                  key={q.qualite}
                  nom="qualite"
                  actif={qualite === q.qualite}
                  choisir={() => setQualite(q.qualite)}
                  libelle={
                    q.qualite === "originale"
                      ? "Originale, telle que déposée"
                      : q.libelle
                  }
                  aide={AIDES[q.qualite]}
                  droite={taille(q.taille_estimee_octets)}
                />
              ))}
            </Groupe>

            <Groupe titre="Sous-titres">
              <Choix
                nom="sous-titres"
                actif={mode === "incrustes"}
                choisir={() => setMode("incrustes")}
                libelle="Incrustés dans l'image"
                desactive={!langues.length}
              />
              <Choix
                nom="sous-titres"
                actif={mode === "fichier"}
                choisir={() => setMode("fichier")}
                libelle="Fichier séparé (.srt)"
                aide="À ajouter vous-même au montage"
                desactive={!langues.length}
              />
              <Choix
                nom="sous-titres"
                actif={mode === "sans"}
                choisir={() => setMode("sans")}
                libelle="Sans sous-titres"
              />
              {langues.length ? (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="langue-st"
                    className="text-petit text-secondaire"
                  >
                    Langue des sous-titres
                  </label>
                  <select
                    id="langue-st"
                    value={langue}
                    disabled={mode === "sans"}
                    onChange={(e) => setLangue(e.target.value)}
                    className="h-12 rounded-lg border border-bordure-forte bg-fond px-4 text-corps"
                  >
                    {langues.map((l) => (
                      <option key={l} value={l}>
                        {nomLangue(l) ?? l}
                      </option>
                    ))}
                  </select>
                  <MentionIA className="mt-1">
                    {MENTIONS.sousTitres} Ils ont été relus par
                    l&apos;archiveur.
                  </MentionIA>
                </div>
              ) : (
                <p className="text-petit text-secondaire">
                  Aucun sous-titre relu par l&apos;archiveur pour cette
                  séquence.
                </p>
              )}
            </Groupe>

            <Groupe titre="Durée">
              <Choix
                nom="duree"
                actif={!marge}
                choisir={() => setMarge(false)}
                libelle="La séquence exacte"
                aide={`De 0:00 à ${formaterDuree(options.duree_s)}`}
              />
              <Choix
                nom="duree"
                actif={marge}
                choisir={() => setMarge(true)}
                libelle={`Avec ${options.marge_s} secondes avant et après`}
                aide="Pour faciliter le montage"
              />
            </Groupe>

            <section aria-labelledby="titre-restauree">
              <h2 id="titre-restauree" className="text-h3 font-semibold">
                Version restaurée
              </h2>
              {options.restauration_disponible ? (
                <div className="mt-3 flex flex-col gap-2">
                  <CaseACocher
                    libelle="Ajouter la version restaurée"
                    aide="Livrée à côté de l'original, jamais à sa place, et marquée « restaurée » dans son nom. L'archiveur l'a autorisée."
                    checked={restauree}
                    onChange={(e) => setRestauree(e.target.checked)}
                  />
                  {(options.traitements_restauration?.length ?? 0) > 0 && (
                    <p className="text-petit text-secondaire">
                      Traitements appliqués :{" "}
                      {options.traitements_restauration!.join(", ")}.
                    </p>
                  )}
                  <MentionIA>{MENTIONS.restauration}</MentionIA>
                </div>
              ) : (
                <p className="mt-2 text-petit text-secondaire">
                  Indisponible pour cette séquence : l&apos;archiveur n&apos;a
                  pas demandé de version restaurée.
                </p>
              )}
            </section>
          </div>

          <aside
            aria-labelledby="titre-fichier"
            className="self-start rounded-2xl border border-bordure bg-surface p-7 lg:sticky lg:top-24"
          >
            <h2 id="titre-fichier" className="text-h3 font-semibold">
              Votre fichier
            </h2>
            <dl className="mt-3">
              {[
                [
                  "Qualité",
                  choisie?.qualite === "originale"
                    ? "Originale"
                    : (choisie?.libelle ?? qualite),
                ],
                [
                  "Sous-titres",
                  mode === "sans"
                    ? "Sans"
                    : `${mode === "incrustes" ? "Incrustés" : "Fichier .srt"}, ${nomLangue(langue) ?? langue}`,
                ],
                ["Durée", formaterDuree(dureeFichier)],
                ["Taille", taille(choisie?.taille_estimee_octets ?? null)],
              ].map(([terme, valeur]) => (
                <div key={terme} className="flex justify-between gap-4 py-2">
                  <dt className="text-corps text-secondaire">{terme}</dt>
                  <dd className="text-right text-corps text-encre">{valeur}</dd>
                </div>
              ))}
            </dl>
            <Bouton
              className="mt-4 w-full"
              onClick={telecharger}
              disabled={enCours || (mode !== "sans" && !langue)}
            >
              {!enCours && (
                <Download
                  aria-hidden="true"
                  className="size-4"
                  strokeWidth={1.75}
                />
              )}
              {enCours ? "Préparation du fichier…" : "Télécharger"}
            </Bouton>
            {enCours && (
              <div className="mt-3" role="status" aria-live="polite">
                <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                  <div className="h-full w-1/3 animate-pulse rounded-full bg-encre motion-reduce:animate-none" />
                </div>
                <p className="mt-2 text-petit text-secondaire">
                  Découpe depuis l&apos;original, sans le modifier…
                </p>
              </div>
            )}
            {preparation.etat === "pret" && (
              <div
                role="status"
                className="mt-3 flex flex-col gap-1 text-petit"
              >
                <p className="text-encre">
                  Votre fichier est prêt. Liens valables quelques minutes :
                </p>
                {preparation.liens.video && (
                  <a
                    href={preparation.liens.video}
                    className="text-encre underline"
                  >
                    Vidéo
                  </a>
                )}
                {preparation.liens.srt && (
                  <a
                    href={preparation.liens.srt}
                    className="text-encre underline"
                  >
                    Sous-titres (.srt)
                  </a>
                )}
                {preparation.liens.restauree && (
                  <a
                    href={preparation.liens.restauree}
                    className="text-encre underline"
                  >
                    Version restaurée (à côté de l&apos;original)
                  </a>
                )}
              </div>
            )}
            {preparation.etat === "echec" && (
              <p role="alert" className="mt-3 text-petit text-erreur">
                {preparation.message}
              </p>
            )}
            <p className="mt-4 text-petit text-secondaire">
              Téléchargements illimités pendant la durée de la licence.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Groupe({
  titre,
  children,
}: {
  titre: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-h3 font-semibold">{titre}</legend>
      {children}
    </fieldset>
  );
}

function Choix({
  nom,
  actif,
  choisir,
  libelle,
  aide,
  droite,
  desactive,
}: {
  nom: string;
  actif: boolean;
  choisir: () => void;
  libelle: string;
  aide?: string;
  droite?: string;
  desactive?: boolean;
}) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-center gap-4 rounded-xl border px-5 py-4",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-encre",
        actif
          ? "border-encre bg-sureleve"
          : "border-bordure bg-fond hover:border-bordure-forte",
        desactive && "cursor-not-allowed opacity-50",
      )}
    >
      <input
        type="radio"
        name={nom}
        checked={actif}
        disabled={desactive}
        onChange={choisir}
        className="size-5 accent-encre"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-corps font-medium text-encre">
          {libelle}
        </span>
        {aide && (
          <span className="block text-petit text-secondaire">{aide}</span>
        )}
      </span>
      {droite && <span className="text-corps text-encre">{droite}</span>}
    </label>
  );
}
