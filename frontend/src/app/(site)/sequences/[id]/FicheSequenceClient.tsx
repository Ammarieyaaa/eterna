"use client";

import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/Avatar";
import { BoutonFavori } from "@/components/BoutonFavori";
import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { Onglets } from "@/components/Onglets";
import { Resultat } from "@/components/Resultat";
import { ContexteCulturel } from "./ContexteCulturel";
import { api, BASE_API, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import { type FicheSequence, formaterTimecode } from "@/lib/recherche";
import { MentionIA } from "@/components/MentionIA";
import { useMentions } from "@/lib/transparence";

type Etat =
  | { etat: "chargement" }
  | { etat: "introuvable" }
  | { etat: "erreur"; message: string }
  | { etat: "pret"; fiche: FicheSequence };


export function FicheSequenceClient({ id, connecte }: { id: string; connecte: boolean }) {
  const t = useTranslations("fiche_sequence");
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [favori, setFavori] = useState(false);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    api
      .lire<FicheSequence>(`/sequences/${id}`)
      .then((fiche) => !annule && setEtat({ etat: "pret", fiche }))
      .catch((e: unknown) => {
        if (annule) return;
        if (e instanceof ErreurApi && e.code === "introuvable") setEtat({ etat: "introuvable" });
        else setEtat({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur") });
      });
    return () => {
      annule = true;
    };
  }, [id, essai, t]);

  useEffect(() => {
    if (!connecte) return;
    api
      .lire<string[]>("/favoris")
      .then((ids) => setFavori(ids.includes(id)))
      .catch(() => setFavori(false));
  }, [connecte, id]);

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16">
      <Link
        href="/recherche"
        onClick={(e) => {
          if (window.history.length > 1) {
            e.preventDefault();
            window.history.back();
          }
        }}
        className="inline-flex items-center gap-2 text-petit text-secondaire hover:text-encre"
      >
        <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100 size-4" /> {t("retour_resultats")}
      </Link>

      {etat.etat === "chargement" && <Squelette />}
      {etat.etat === "introuvable" && (
        <EtatEcran
          etat="vide"
          className="mt-8"
          message={t("introuvable")}
          action={<LienBouton href="/recherche" variante="secondaire" taille="petit">{t("faire_recherche")}</LienBouton>}
        />
      )}
      {etat.etat === "erreur" && (
        <EtatEcran etat="erreur" className="mt-8" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />
      )}
      {etat.etat === "pret" && <Fiche fiche={etat.fiche} connecte={connecte} favori={favori} />}
    </div>
  );
}

function Fiche({ fiche, connecte, favori }: { fiche: FicheSequence; connecte: boolean; favori: boolean }) {
  const t = useTranslations("fiche_sequence");
  const f = useFormats();
  const mentions = useMentions();
  const video = useRef<HTMLVideoElement>(null);
  const [temps, setTemps] = useState(0);
  const lignes = fiche.transcription.lignes;
  const active = lignes.findLastIndex((l) => l.debut_s <= temps + 0.05);

  const allerA = useCallback((secondes: number) => {
    setTemps(secondes);
    if (video.current) {
      video.current.currentTime = secondes;
      void video.current.play().catch(() => undefined);
    }
  }, []);

  const languesParlees = f.liste(fiche.langues.map((l) => f.langue(l)));
  const languesSousTitres = f.liste(fiche.langues_sous_titres.map((l) => f.langue(l)));

  return (
    // Mobile : lecteur, encadré licence, onglets. Grand écran : l'encadré à droite (maquette B3).
    <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_400px] lg:grid-rows-[auto_1fr] lg:gap-x-10">
      <div className="order-1 min-w-0 lg:col-start-1 lg:row-start-1">
        <Lecteur fiche={fiche} video={video} surTemps={setTemps} />
        {fiche.langues_sous_titres.length > 0 && <MentionIA className="mt-2">{mentions.sousTitres}</MentionIA>}
      </div>
      <div className="order-3 min-w-0 lg:col-start-1 lg:row-start-2">
        <Onglets
          libelle={t("a_propos")}
          onglets={[
            {
              id: "transcription",
              libelle: t("transcription"),
              contenu: (
                <div className="pt-6">
                  {lignes.length === 0 ? (
                    <p className="text-corps text-secondaire">{t("aucune_parole")}</p>
                  ) : (
                    <ol className="flex flex-col gap-1">
                      {lignes.map((ligne, i) => (
                        <li key={`${ligne.debut_s}-${i}`}>
                          <button
                            type="button"
                            onClick={() => allerA(ligne.debut_s)}
                            aria-current={i === active ? "true" : undefined}
                            className={cx(
                              "grid w-full grid-cols-[48px_1fr] items-baseline gap-3 rounded-md border-s-2 px-4 py-3 text-start",
                              i === active ? "border-sous-titre bg-surface" : "border-transparent hover:bg-surface",
                            )}
                          >
                            <span className="font-narrow text-timecode text-secondaire">
                              {formaterTimecode(ligne.debut_s)}
                            </span>
                            {/* La parole garde son sens d'écriture (derja, arabe) quelle que soit la langue de l'interface. */}
                            <span dir="auto" className="font-parole text-parole text-encre">
                              {t("citation", { texte: ligne.texte })}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className="mt-6 text-petit text-secondaire">
                    {fiche.transcription.relue && fiche.transcription.verifiee_par
                      ? t("texte_verifie", { nom: fiche.transcription.verifiee_par })
                      : t("texte_non_relu")}
                    {languesSousTitres && ` ${t("sous_titres_en", { langues: languesSousTitres })}`}
                  </p>
                  <MentionIA className="mt-2">{mentions.transcription}</MentionIA>
                </div>
              ),
            },
            {
              id: "droits",
              libelle: t("droits"),
              contenu: (
                <div className="grid gap-8 pt-6 sm:grid-cols-2">
                  <ListeDroits titre={t("peut_faire")} elements={fiche.droits.peut} />
                  <ListeDroits titre={t("ne_peut_pas_faire")} elements={fiche.droits.ne_peut_pas} />
                </div>
              ),
            },
            {
              id: "contexte",
              libelle: t("contexte"),
              contenu: <ContexteCulturel sequenceId={fiche.id} connecte={connecte} allerA={allerA} />,
            },
            {
              id: "similaires",
              libelle: t("similaires"),
              contenu: (
                <div className="pt-2">
                  {fiche.similaires.length > 0 && <MentionIA className="pt-4 pb-2">{mentions.similaires}</MentionIA>}
                  {fiche.similaires.length === 0 ? (
                    <p className="pt-4 text-corps text-secondaire">{t("pas_de_similaires")}</p>
                  ) : (
                    fiche.similaires.map((r) => (
                      <Resultat key={r.id} resultat={r} connecte={connecte} retour={`/sequences/${fiche.id}`} />
                    ))
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      <aside
        aria-label={t("licence_aria")}
        className="order-2 h-fit rounded-xl bg-surface p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:p-8"
      >
        <h1 className="text-h2 font-semibold text-encre lg:text-h1">{fiche.titre}</h1>
        <p className="mt-3 font-narrow text-meta text-secondaire">
          {f.liste([fiche.lieu, fiche.annee])}
          <br />
          {f.liste([languesParlees && t("en_langues", { langues: languesParlees }), f.duree(fiche.duree_s)])}
        </p>

        <div className="mt-5 flex items-center gap-3 border-b border-bordure pb-5">
          <Avatar nom={fiche.archiveur} />
          <p className="text-corps text-encre">
            {fiche.archiveur}
            <span className="block text-petit text-secondaire">{t("a_depose_ce_film")}</span>
          </p>
        </div>

        <div className="flex gap-3 border-b border-bordure py-5">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-succes" strokeWidth={1.75} />
          <p className="text-corps text-encre">
            {t("accord_personnes")}
            <span className="block text-petit text-secondaire">
              {t("personnes_accord", { n: fiche.personnes_filmees })}
            </span>
          </p>
        </div>

        <div className="py-5">
          {fiche.prix_des !== null && (
            <div className="flex items-baseline justify-between">
              <p className="text-corps text-encre">
                {t("a_partir_de")}
                <span className="block text-petit text-secondaire">{t("selon_usage")}</span>
              </p>
              <p className="text-h2 font-semibold text-encre">{f.prix(fiche.prix_des)}</p>
            </div>
          )}
          <p className="mt-4 text-petit text-secondaire">
            {fiche.gratuit_education && `${t("gratuit_education")} `}
            {t("part_archiveur", { archiveur: fiche.archiveur, pourcent: fiche.part_archiveur_pourcent })}
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <LienBouton href={`/sequences/${fiche.id}/licence`}>{t("choisir_licence")}</LienBouton>
          <BoutonFavori
            sequenceId={fiche.id}
            titre={fiche.titre}
            connecte={connecte}
            actif={favori}
            retour={`/sequences/${fiche.id}`}
            avecTexte
          />
        </div>

        <p className="mt-6 text-petit text-secondaire">
          {t.rich("apparaissez", {
            lien: (texte) => (
              <Link href={`/sequences/${fiche.id}/retrait`} className="text-encre underline underline-offset-2">
                {texte}
              </Link>
            ),
          })}
        </p>
      </aside>
    </div>
  );
}

function Lecteur({
  fiche,
  video,
  surTemps,
}: {
  fiche: FicheSequence;
  video: React.RefObject<HTMLVideoElement | null>;
  surTemps: (t: number) => void;
}) {
  const t = useTranslations("fiche_sequence");
  const f = useFormats();
  const pistes = [...fiche.langues_sous_titres, "original"];
  const nomPiste = (p: string) => (p === "original" ? t("langue_originale") : (f.langue(p) ?? p));
  const [langue, setLangue] = useState(fiche.langues_sous_titres.includes("fr") ? "fr" : pistes[0]!);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    for (const piste of Array.from(element.textTracks)) {
      piste.mode = piste.language === langue ? "showing" : "disabled";
    }
  }, [langue, video]);

  if (!fiche.apercu) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center gap-2 rounded-xl bg-ecran px-6 text-center text-sur-ecran">
        <p className="text-corps">{t("apercu_preparation")}</p>
        <p className="text-petit text-sur-ecran/70">{t("apercu_preparation_detail")}</p>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl bg-ecran">
      <video
        ref={video}
        src={fiche.apercu}
        controls
        preload="metadata"
        crossOrigin="anonymous"
        className="lecteur-eterna aspect-video w-full"
        onTimeUpdate={(e) => surTemps(e.currentTarget.currentTime)}
      >
        {pistes.map((p) => (
          <track
            key={p}
            kind="subtitles"
            srcLang={p}
            label={nomPiste(p)}
            src={`${BASE_API}/sequences/${fiche.id}/sous-titres.vtt?langue=${p}`}
            default={p === langue}
          />
        ))}
      </video>
      <p className="pointer-events-none absolute top-3 start-4 text-petit text-sur-ecran/80">
        {t("apercu_basse_qualite")}
      </p>
      <label className="absolute top-3 end-4">
        <span className="sr-only">{t("langue_sous_titres")}</span>
        <select
          value={langue}
          onChange={(e) => setLangue(e.target.value)}
          className="rounded-md bg-ecran/70 px-2 py-1 text-petit text-sur-ecran"
        >
          {pistes.map((p) => (
            <option key={p} value={p}>
              {nomPiste(p)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function ListeDroits({ titre, elements }: { titre: string; elements: string[] }) {
  return (
    <div>
      <h2 className="text-corps font-medium text-encre">{titre}</h2>
      <ul className="mt-3 flex list-disc flex-col gap-2 ps-5 text-corps text-secondaire">
        {elements.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </div>
  );
}

function Squelette() {
  const t = useTranslations("fiche_sequence");
  return (
    <div role="status" aria-label={t("chargement")} className="mt-6 grid grid-cols-1 animate-pulse gap-10 lg:grid-cols-[1fr_400px]">
      <div className="aspect-video rounded-xl bg-sureleve" />
      <div className="h-96 rounded-xl bg-sureleve" />
    </div>
  );
}
