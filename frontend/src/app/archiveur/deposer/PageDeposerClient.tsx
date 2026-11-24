"use client";

import { CircleCheck, Film, Upload } from "lucide-react";
import { LienDocument } from "@/components/LienDocument";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChoixLangues } from "@/components/ChoixLangues";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ, classesSaisie } from "@/components/Champ";
import { ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import {
  codesLangues as codesDe,
  envoyerDepot,
  OPTIONS_PAR_DEFAUT,
  TAILLE_MAX_OCTETS,
  codesLangues,
  type OptionsIA,
} from "@/lib/depot";
import { MentionIA } from "@/components/MentionIA";
import { useMentions } from "@/lib/transparence";

type Envoi =
  | { etat: "repos" }
  | { etat: "envoi"; pourcent: number }
  | { etat: "erreur"; message: string; surFichier: boolean };

/** Lit la durée d'une vidéo ou d'un audio dans le navigateur, sans l'envoyer. */
function lireDuree(fichier: File, rappel: (secondes: number | null) => void) {
  if (typeof URL.createObjectURL !== "function") return rappel(null);
  const media = document.createElement(fichier.type.startsWith("audio/") ? "audio" : "video");
  const url = URL.createObjectURL(fichier);
  media.preload = "metadata";
  media.onloadedmetadata = () => {
    rappel(Number.isFinite(media.duration) ? media.duration : null);
    URL.revokeObjectURL(url);
  };
  media.onerror = () => {
    rappel(null);
    URL.revokeObjectURL(url);
  };
  media.src = url;
}

/** C3 · Formulaire de dépôt. Rien n'est publié ici : l'archiveur vérifiera et signera ensuite. */
/** Langues proposées au dépôt ; « Autre » reste possible pour les langues parlées. */
const LANGUES_PARLEES = [
  "derja", "arabe", "français", "anglais", "espagnol", "wolof", "créole haïtien",
  "amazigh", "kabyle", "lingala", "arabe libanais",
] as const;
/** Sous-titres : seulement les langues que le modèle de traduction local sait produire (P-04). */
const LANGUES_SOUS_TITRES = ["français", "arabe", "anglais", "espagnol", "wolof", "créole haïtien", "lingala"] as const;

export function PageDeposerClient() {
  const t = useTranslations("deposer");
  const f = useFormats();
  const mentions = useMentions();
  // Les options gardent leur nom français (valeur envoyée à l'API) ; l'affichage est traduit.
  const nomLangue = (nom: string) => f.langue(codesDe(nom)[0] ?? nom) ?? nom;
  const router = useRouter();
  const idFichier = useId();
  const champFichier = useRef<HTMLInputElement>(null);
  const champFormulaires = useRef<HTMLInputElement>(null);

  const [fichier, setFichier] = useState<File | null>(null);
  const [duree, setDuree] = useState<number | null>(null);
  // Lecture locale du fichier choisi (rien n'est envoyé avant « Envoyer »).
  const apercuLocal = useMemo(() => (fichier && typeof URL.createObjectURL === "function" ? URL.createObjectURL(fichier) : null), [fichier]);
  useEffect(() => () => {
    if (apercuLocal) URL.revokeObjectURL(apercuLocal);
  }, [apercuLocal]);
  const [survol, setSurvol] = useState(false);
  const [titre, setTitre] = useState("");
  const [annee, setAnnee] = useState("");
  const [lieu, setLieu] = useState("");
  const [langues, setLangues] = useState("");
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState<OptionsIA>(OPTIONS_PAR_DEFAUT);
  const [languesSousTitres, setLanguesSousTitres] = useState("Français");
  const [droits, setDroits] = useState(false);
  const [accord, setAccord] = useState(false);
  const [education, setEducation] = useState(true);
  const [formulaires, setFormulaires] = useState<File[]>([]);
  const [conditions, setConditions] = useState(false);
  const [envoi, setEnvoi] = useState<Envoi>({ etat: "repos" });

  const enCours = envoi.etat === "envoi";
  const pret = fichier !== null && titre.trim() !== "" && droits && conditions && !enCours;

  function choisir(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("video/") && !f.type.startsWith("audio/")) {
      setEnvoi({ etat: "erreur", message: t("pas_video"), surFichier: true });
      return;
    }
    if (f.size > TAILLE_MAX_OCTETS) {
      setEnvoi({ etat: "erreur", message: t("trop_gros"), surFichier: true });
      return;
    }
    setEnvoi({ etat: "repos" });
    setFichier(f);
    setDuree(null);
    lireDuree(f, setDuree);
  }

  function option<K extends keyof OptionsIA>(cle: K, valeur: OptionsIA[K]) {
    setOptions((o) => ({ ...o, [cle]: valeur }));
  }

  async function deposer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret || !fichier) return;
    setEnvoi({ etat: "envoi", pourcent: 0 });
    try {
      const archive = await envoyerDepot(
        {
          fichier,
          titre,
          annee,
          lieu,
          langues,
          description,
          options: { ...options, langues_sous_titres: codesLangues(languesSousTitres) },
          droitsDetenus: droits,
          accordPersonnes: accord,
          educationGratuite: education,
          formulaires,
          conditionsAcceptees: conditions,
        },
        (pourcent) => setEnvoi({ etat: "envoi", pourcent }),
      );
      router.push(`/archiveur/archives/${archive.id}/preparation`);
    } catch (erreur) {
      const surFichier = erreur instanceof ErreurApi && erreur.code === "invalide";
      const message = erreur instanceof Error ? erreur.message : t("echec_envoi");
      setEnvoi({ etat: "erreur", message, surFichier });
    }
  }

  const erreurFichier = envoi.etat === "erreur" && envoi.surFichier ? envoi.message : null;
  const erreurGenerale = envoi.etat === "erreur" && !envoi.surFichier ? envoi.message : null;

  return (
    <form onSubmit={deposer} noValidate className="mx-auto max-w-[1100px]">
      <h1 className="text-h1 font-semibold">{t("titre")}</h1>
      <p className="mt-2 text-corps-large text-secondaire">
        {t("sous_titre")}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 xl:grid-cols-[1fr_420px]">
        {/* Colonne de gauche : fichier et informations */}
        {/* Fichier et informations sur un panneau, comme les choix de droite : deux blocs nets. */}
        <div className="flex min-w-0 flex-col gap-4 self-start rounded-xl border border-bordure bg-surface p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setSurvol(true);
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSurvol(false);
              choisir(e.dataTransfer.files[0]);
            }}
            className={cx(
              "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed bg-fond px-6 py-10 text-center",
              survol ? "border-accent" : "border-bordure-forte",
            )}
          >
            {apercuLocal && fichier?.type.startsWith("video/") ? (
              <video src={apercuLocal} controls preload="metadata" aria-label={t("apercu_de", { nom: fichier.name })} className="aspect-video w-full rounded-lg bg-encre object-contain" />
            ) : apercuLocal && fichier?.type.startsWith("audio/") ? (
              <audio src={apercuLocal} controls aria-label={t("ecoute_de", { nom: fichier.name })} className="w-full" />
            ) : (
              <>
                <Upload aria-hidden="true" className="size-6 text-encre" strokeWidth={1.75} />
                <p className="text-corps font-medium text-encre">{t("glisser_deposer")}</p>
              </>
            )}
            <p id={`${idFichier}-aide`} className="text-petit text-secondaire">
              {fichier ? t("aide_remplacer") : t("aide_fichier")}
            </p>
            <input
              ref={champFichier}
              id={idFichier}
              type="file"
              accept="video/*,audio/*"
              className="sr-only"
              aria-describedby={`${idFichier}-aide`}
              onChange={(e) => choisir(e.target.files?.[0])}
              disabled={enCours}
            />
            <Bouton
              variante="secondaire"
              onClick={() => champFichier.current?.click()}
              disabled={enCours}
              aria-controls={idFichier}
            >
              {fichier ? t("changer_fichier") : t("bouton_choisir")}
            </Bouton>
          </div>

          {fichier && (
            <div className="flex items-center gap-4 rounded-xl border border-bordure bg-fond px-5 py-4">
              <Film aria-hidden="true" className="size-5 shrink-0 text-secondaire" strokeWidth={1.75} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-corps font-medium text-encre">
                  <span dir="auto">{fichier.name}</span>
                  {duree !== null && `${t("separateur")}${f.dureeLongue(duree)}`}
                </p>
                <p className="text-petit text-secondaire">{t("original_garde")}</p>
              </div>
              <CircleCheck aria-label={t("fichier_pret")} className="size-5 shrink-0 text-succes" strokeWidth={1.75} />
            </div>
          )}
          {erreurFichier && (
            <p role="alert" className="text-petit text-erreur">
              {erreurFichier}
            </p>
          )}

          <h2 className="mt-4 text-h3 font-semibold">{t("titre_informations")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ libelle={t("champ_titre")} dir="auto" value={titre} onChange={(e) => setTitre(e.target.value)} required />
            <Champ
              libelle={t("champ_annee")}
              inputMode="numeric"
              dir="ltr"
              value={annee}
              onChange={(e) => setAnnee(e.target.value.replace(/\D/g, "").slice(0, 4))}
            />
            <Champ libelle={t("champ_lieu")} dir="auto" value={lieu} onChange={(e) => setLieu(e.target.value)} />
            <ChoixLangues
              libelle={t("champ_langues")}
              options={LANGUES_PARLEES}
              valeur={langues}
              changer={setLangues}
              libelleOption={nomLangue}
              autre
            />
          </div>
          <ZoneTexte libelle={t("champ_description")} valeur={description} changer={setDescription} />
        </div>

        {/* Colonne de droite : options de l'IA, droits, commission */}
        <div className="flex flex-col gap-5">
          <fieldset className="rounded-xl bg-surface p-6">
            <legend className="sr-only">{t("titre_options_ia")}</legend>
            <h2 aria-hidden="true" className="text-h3 font-semibold">
              {t("titre_options_ia")}
            </h2>
            <p className="mt-2 text-petit text-secondaire">
              {t("aide_options_ia")}
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <CaseACocher
                libelle={t("option_sequences")}
                checked={options.sequences}
                onChange={(e) => option("sequences", e.target.checked)}
              />
              <CaseACocher
                libelle={t("option_sous_titres")}
                checked={options.sous_titres}
                onChange={(e) => option("sous_titres", e.target.checked)}
              />
              {options.sous_titres && (
                <ChoixLangues
                  libelle={t("champ_sous_titres")}
                  className="ms-8"
                  options={LANGUES_SOUS_TITRES}
                  valeur={languesSousTitres}
                  changer={setLanguesSousTitres}
                  libelleOption={nomLangue}
                />
              )}
              <CaseACocher
                libelle={t("option_titres")}
                checked={options.titres}
                onChange={(e) => option("titres", e.target.checked)}
              />
              <CaseACocher
                libelle={t("option_prix")}
                checked={options.prix}
                onChange={(e) => option("prix", e.target.checked)}
              />
              <CaseACocher
                libelle={t("option_restauration")}
                aide={t("restauration_aide")}
                checked={options.restauration}
                onChange={(e) => option("restauration", e.target.checked)}
              />
            </div>
            <MentionIA className="mt-4">{mentions.traitementLocal}</MentionIA>
          </fieldset>

          <fieldset className="rounded-xl border border-bordure bg-surface p-6">
            <legend className="sr-only">{t("titre_droits")}</legend>
            <h2 aria-hidden="true" className="text-h3 font-semibold">
              {t("titre_droits")}
            </h2>
            <div className="mt-4 flex flex-col gap-3">
              <CaseACocher
                libelle={t("champ_droits")}
                checked={droits}
                onChange={(e) => setDroits(e.target.checked)}
              />
              <CaseACocher
                libelle={t("champ_accord")}
                checked={accord}
                onChange={(e) => setAccord(e.target.checked)}
              />
              <CaseACocher
                libelle={t("education")}
                aide={t("education_aide")}
                checked={education}
                onChange={(e) => setEducation(e.target.checked)}
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input
                ref={champFormulaires}
                type="file"
                multiple
                accept=".pdf,image/*"
                className="sr-only"
                aria-label={t("formulaires_aria")}
                onChange={(e) => setFormulaires(Array.from(e.target.files ?? []))}
                disabled={enCours}
              />
              <Bouton variante="secondaire" onClick={() => champFormulaires.current?.click()} disabled={enCours}>
                {t("bouton_formulaires")}
              </Bouton>
              {formulaires.length > 0 && (
                <span className="text-petit text-secondaire">
                  {t("fichiers_ajoutes", { n: formulaires.length })}
                </span>
              )}
            </div>
          </fieldset>

          <p className="text-petit text-secondaire">
            {t("commission_aide")}
          </p>

          <CaseACocher
            libelle={
              <>
                {t("accepte_conditions")}{" "}
                <LienDocument document="conditions" className="underline hover:no-underline">
                  {t("conditions_depot")}
                </LienDocument>
              </>
            }
            checked={conditions}
            onChange={(e) => setConditions(e.target.checked)}
          />

          {enCours && (
            <div>
              <div
                role="progressbar"
                aria-label={t("envoi_aria")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={envoi.pourcent}
                className="h-2 overflow-hidden rounded-full bg-surface"
              >
                <div className="h-full bg-encre transition-[width]" style={{ width: `${envoi.pourcent}%` }} />
              </div>
              <p className="mt-2 text-petit text-secondaire" aria-live="polite">
                {t("envoi_en_cours", { pourcent: envoi.pourcent })}
              </p>
            </div>
          )}
          {erreurGenerale && (
            <div role="alert" className="flex flex-col gap-3 rounded-xl bg-surface p-4">
              <p className="text-petit text-erreur">{erreurGenerale}</p>
              <Bouton type="submit" variante="secondaire" taille="petit" className="self-start">
                {t("reessayer")}
              </Bouton>
            </div>
          )}

          <Bouton type="submit" disabled={!pret} className="w-full">
            {enCours ? t("envoi_en_cours", { pourcent: envoi.etat === "envoi" ? envoi.pourcent : 0 }) : t("bouton_envoyer")}
          </Bouton>
          {!pret && !enCours && (
            <p className="text-petit text-secondaire">
              {t("pour_deposer")}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}

function ZoneTexte({ libelle, valeur, changer }: { libelle: string; valeur: string; changer: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-petit font-medium text-encre">
        {libelle}
      </label>
      <textarea
        id={id}
        rows={3}
        maxLength={5000}
        dir="auto"
        value={valeur}
        onChange={(e) => changer(e.target.value)}
        className={cx(classesSaisie, "h-auto py-3")}
      />
    </div>
  );
}
