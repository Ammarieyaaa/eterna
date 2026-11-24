"use client";

import { Download, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton, classesBouton, LienBouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { EtatEcran } from "@/components/EtatEcran";
import { MentionIA } from "@/components/MentionIA";
import { api, BASE_API, ErreurApi } from "@/lib/api";
import { formaterTimecode } from "@/lib/recherche";
import { useMentions } from "@/lib/transparence";

/**
 * P-15 · Onglet « Contexte culturel » de la fiche séquence (B3).
 *
 * Le créateur demande la fiche ; le worker repère, avec un glossaire local (règle 5), les
 * sujets cités. Chaque repère est une phrase recopiée de Wikipédia, avec le moment où le
 * sujet est cité (règle 7).
 *
 * PX-05 (règles 6 et 9) : l'archiveur (ou l'équipe) relit chaque fiche prête, écarte les
 * repères qu'il refuse et valide le reste. Avant, le créateur sait seulement qu'elle attend.
 * L'archiveur peut aussi retirer toutes les fiches de la séquence.
 */

export type SourceFiche = {
  id: string;
  type: "wikipedia";
  titre: string;
  url: string;
  licence?: string;
};

export type FicheCulturelle = {
  id: string;
  /** « a_valider » : prête, mais l'archiveur ne l'a pas encore validée (vue du créateur). */
  statut: "en_cours" | "prete" | "a_valider" | "vide" | "echec";
  affirmations: { texte: string; source: string; citation: string; debut_s: number }[];
  sources: SourceFiche[];
  remarque: string | null;
  validee?: boolean;
  validee_le?: string | null;
  demandeur?: string;
};

type Reponse =
  | { controle: false; peut_demander: boolean; retiree: boolean; fiche: FicheCulturelle | null }
  | { controle: true; peut_demander: false; retiree: boolean; fiches: FicheCulturelle[] };

type Etat =
  | { etat: "chargement" }
  | { etat: "non_connecte" }
  | { etat: "erreur"; message: string }
  | { etat: "pret"; reponse: Reponse };

const ATTENTE_MS = 1500;

export function ContexteCulturel({
  sequenceId,
  connecte,
  allerA,
}: {
  sequenceId: string;
  connecte: boolean;
  allerA: (secondes: number) => void;
}) {
  const t = useTranslations("contexte_culturel");
  const [etat, setEtat] = useState<Etat>(connecte ? { etat: "chargement" } : { etat: "non_connecte" });
  const [essai, setEssai] = useState(0);
  const [action, setAction] = useState<string | null>(null);
  const url = `/sequences/${sequenceId}/fiche-culturelle`;

  const charger = useCallback(
    () =>
      api.lire<Reponse>(url).then(
        (reponse) => setEtat({ etat: "pret", reponse }),
        (e: unknown) => {
          if (e instanceof ErreurApi && e.code === "non_connecte") setEtat({ etat: "non_connecte" });
          else setEtat({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur") });
        },
      ),
    [url, t],
  );

  useEffect(() => {
    if (!connecte) return;
    void charger();
  }, [connecte, charger, essai]);

  // Préparation en cours : on revient voir toutes les quelques secondes.
  const enCours = etat.etat === "pret" && !etat.reponse.controle && etat.reponse.fiche?.statut === "en_cours";
  useEffect(() => {
    if (!enCours) return;
    const minuteur = window.setTimeout(() => void charger(), ATTENTE_MS);
    return () => window.clearTimeout(minuteur);
  }, [enCours, charger, etat]);

  const agir = async (appel: () => Promise<unknown>) => {
    setAction(null);
    try {
      await appel();
      await charger();
    } catch (e) {
      setAction(e instanceof Error ? e.message : t("erreur"));
    }
  };
  const demander = () => agir(() => api.creer(url));
  const valider = (ficheId: string, ecarter: string[]) =>
    agir(() => api.creer(`${url}/${ficheId}/validation`, { ecarter }));
  const retirer = () => {
    if (!window.confirm(t("confirmer_retrait"))) return;
    void agir(() => api.creer(`${url}/retrait`));
  };

  return (
    <div className="flex flex-col gap-4 pt-6">
      {etat.etat === "non_connecte" && (
        <EtatEcran
          etat="vide"
          message={t("non_connecte")}
          action={
            <LienBouton
              href={`/connexion?suite=${encodeURIComponent(`/sequences/${sequenceId}`)}`}
              variante="secondaire"
              taille="petit"
            >
              {t("se_connecter")}
            </LienBouton>
          }
        />
      )}
      {etat.etat === "chargement" && <EtatEcran etat="chargement" message={t("chargement")} />}
      {etat.etat === "erreur" && <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />}
      {etat.etat === "pret" &&
        (etat.reponse.controle ? (
          <VueArchiveur reponse={etat.reponse} allerA={allerA} retirer={retirer} valider={valider} />
        ) : (
          <VueCreateur
            reponse={etat.reponse}
            allerA={allerA}
            demander={demander}
            actualiser={() => void charger()}
            urlPdf={`${BASE_API}${url}.pdf`}
          />
        ))}
      {action && (
        <p role="alert" className="text-petit text-erreur">
          {action}
        </p>
      )}
    </div>
  );
}

function VueCreateur({
  reponse,
  allerA,
  demander,
  actualiser,
  urlPdf,
}: {
  reponse: Extract<Reponse, { controle: false }>;
  allerA: (s: number) => void;
  demander: () => Promise<void>;
  actualiser: () => void;
  urlPdf: string;
}) {
  const t = useTranslations("contexte_culturel");
  const mentions = useMentions();
  const { fiche } = reponse;
  if (reponse.retiree) {
    return <EtatEcran etat="vide" message={t("retiree")} />;
  }
  if (!fiche) {
    if (!reponse.peut_demander) {
      return <EtatEcran etat="vide" message={t("reservee_createurs")} />;
    }
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="max-w-[60ch] text-corps text-secondaire">{t("intro")}</p>
        <Bouton onClick={() => void demander()}>{t("preparer")}</Bouton>
        <MentionIA>{mentions.ficheCulturelleDemande}</MentionIA>
      </div>
    );
  }
  if (fiche.statut === "en_cours") {
    return (
      <EtatEcran etat="chargement" message={t("preparation")} />
    );
  }
  if (fiche.statut === "a_valider") {
    return (
      <EtatEcran
        etat="vide"
        message={t("a_valider")}
        action={
          <Bouton variante="secondaire" taille="petit" onClick={actualiser}>
            {t("actualiser")}
          </Bouton>
        }
      />
    );
  }
  if (fiche.statut === "echec") {
    return (
      <EtatEcran
        etat="erreur"
        message={fiche.remarque ?? t("echec")}
        reessayer={() => void demander()}
      />
    );
  }
  return (
    <>
      <Fiche fiche={fiche} allerA={allerA} />
      {fiche.statut === "prete" && (
        <div className="flex flex-col items-start gap-2 border-t border-bordure pt-4">
          <a href={urlPdf} download className={classesBouton("secondaire", "petit")}>
            <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("telecharger_pdf")}
          </a>
          <p className="text-petit text-secondaire">
            {t.rich("pdf_verifiable", {
              lien: (texte) => (
                <Link href="/verifier" className="underline underline-offset-2">
                  {texte}
                </Link>
              ),
            })}
          </p>
        </div>
      )}
      {/* Une fiche que l'archiveur a validée, même vide, n'est pas refaite : il l'a décidé. */}
      {fiche.statut === "vide" && reponse.peut_demander && !fiche.validee && (
        <Bouton variante="secondaire" taille="petit" className="self-start" onClick={() => void demander()}>
          {t("chercher_nouveau")}
        </Bouton>
      )}
    </>
  );
}

function VueArchiveur({
  reponse,
  allerA,
  retirer,
  valider,
}: {
  reponse: Extract<Reponse, { controle: true }>;
  allerA: (s: number) => void;
  retirer: () => void;
  valider: (ficheId: string, ecarter: string[]) => Promise<void>;
}) {
  const t = useTranslations("contexte_culturel");
  if (reponse.retiree && reponse.fiches.length === 0) {
    return (
      <EtatEcran
        etat="vide"
        message={t("vous_avez_retire")}
      />
    );
  }
  if (reponse.fiches.length === 0) {
    return (
      <EtatEcran
        etat="vide"
        message={t("aucune_demande")}
      />
    );
  }
  const aRelire = reponse.fiches.filter((f) => f.statut === "prete" && !f.validee).length;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-corps text-secondaire">
          {t("a_relire", { n: aRelire })}
        </p>
        <Bouton variante="secondaire" taille="petit" onClick={retirer}>
          {t("retirer")}
        </Bouton>
      </div>
      {reponse.fiches.map((fiche) => (
        <section key={fiche.id} aria-label={t("demandee_par", { nom: fiche.demandeur ?? "" })} className="rounded-xl bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <p className="font-narrow text-meta text-secondaire">{t("demandee_par", { nom: fiche.demandeur ?? "" })}</p>
            {fiche.validee ? (
              <Badge etat="valide">{t("validee")}</Badge>
            ) : (
              fiche.statut === "prete" && <Badge etat="non-relu">{t("a_relire_badge")}</Badge>
            )}
          </div>
          {fiche.statut === "prete" && !fiche.validee ? (
            <Relecture fiche={fiche} allerA={allerA} valider={valider} />
          ) : (
            <Fiche fiche={fiche} allerA={allerA} />
          )}
        </section>
      ))}
    </div>
  );
}

/**
 * PX-05 · L'archiveur garde ou écarte chaque repère, puis valide. Un repère écarté n'est
 * jamais montré au créateur ; tout écarter donne une fiche vide, qui n'est pas refaite.
 */
function Relecture({
  fiche,
  allerA,
  valider,
}: {
  fiche: FicheCulturelle;
  allerA: (s: number) => void;
  valider: (ficheId: string, ecarter: string[]) => Promise<void>;
}) {
  const t = useTranslations("contexte_culturel");
  const mentions = useMentions();
  const [ecartes, setEcartes] = useState<Set<string>>(() => new Set());
  const [envoi, setEnvoi] = useState(false);
  const gardes = fiche.affirmations.length - ecartes.size;
  const basculer = (source: string, garder: boolean) =>
    setEcartes((avant) => {
      const apres = new Set(avant);
      if (garder) apres.delete(source);
      else apres.add(source);
      return apres;
    });
  const titres = new Map(fiche.sources.map((s) => [s.id, s.titre]));

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-corps text-encre">{t("decochez")}</legend>
        {fiche.affirmations.map((a) => (
          <div key={a.source} className="max-w-[70ch] border-b border-bordure pb-4 last:border-b-0 last:pb-0">
            <CaseACocher
              checked={!ecartes.has(a.source)}
              onChange={(e) => basculer(a.source, e.target.checked)}
              libelle={
                <span className="text-corps text-encre">
                  {/* Phrase recopiée de Wikipédia en français (règle 7) : jamais traduite. */}
                  <span lang="fr">{a.texte}</span>{" "}
                  <span className="text-petit text-secondaire">({t("wikipedia", { titre: titres.get(a.source) ?? "" })})</span>
                </span>
              }
            />
            <button
              type="button"
              onClick={() => allerA(a.debut_s)}
              className="mt-1 ms-8 text-start text-petit text-secondaire hover:text-encre"
            >
              <span className="underline underline-offset-2">{t("cite_a", { temps: formaterTimecode(a.debut_s) })}</span>{" "}
              <span className="font-parole" dir="auto">{t("citation", { texte: a.citation })}</span>
            </button>
          </div>
        ))}
      </fieldset>
      <MentionIA>{mentions.ficheCulturelleARelire}</MentionIA>
      <div className="flex flex-col items-start gap-2 border-t border-bordure pt-4">
        <Bouton
          disabled={envoi}
          onClick={async () => {
            setEnvoi(true);
            await valider(fiche.id, [...ecartes]);
            setEnvoi(false);
          }}
        >
          {envoi ? t("validation") : gardes === 0 ? t("valider_sans") : t("valider_fiche", { n: gardes })}
        </Bouton>
        <p className="text-petit text-secondaire">
          {gardes === 0 ? t("tout_ecarte") : t("seulement_coches")}
        </p>
      </div>
    </div>
  );
}

function Fiche({ fiche, allerA }: { fiche: FicheCulturelle; allerA: (s: number) => void }) {
  const t = useTranslations("contexte_culturel");
  const mentions = useMentions();
  if (fiche.statut !== "prete") {
    return <EtatEcran etat="vide" message={fiche.remarque ?? t("pas_assez_sources")} />;
  }
  const numeros = new Map(fiche.sources.map((s, i) => [s.id, i + 1]));
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-4">
        {fiche.affirmations.map((a) => (
          <li key={a.source} className="max-w-[70ch]">
            <p className="text-corps text-encre">
              {/* Phrase recopiée de Wikipédia en français (règle 7) : jamais traduite. */}
              <span lang="fr">{a.texte}</span>{" "}
              <a
                href={`#source-${fiche.id}-${a.source}`}
                className="align-super text-legende text-secondaire underline underline-offset-2"
                aria-label={t("source_n", { n: numeros.get(a.source) ?? 0 })}
              >
                [{numeros.get(a.source)}]
              </a>
            </p>
            <button
              type="button"
              onClick={() => allerA(a.debut_s)}
              className="mt-1 text-start text-petit text-secondaire hover:text-encre"
            >
              <span className="underline underline-offset-2">{t("cite_a", { temps: formaterTimecode(a.debut_s) })}</span>
              {" "}
              <span className="font-parole" dir="auto">{t("citation", { texte: a.citation })}</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="border-t border-bordure pt-4">
        <h3 className="text-petit font-medium text-encre">{t("sources")}</h3>
        <ol className="mt-2 flex flex-col gap-2 text-petit text-secondaire">
          {fiche.sources.map((s) => (
            <li key={s.id} id={`source-${fiche.id}-${s.id}`}>
              [{numeros.get(s.id)}] <LienSource source={s} />
            </li>
          ))}
        </ol>
      </div>
      {fiche.remarque && <p className="text-petit text-secondaire">{fiche.remarque}</p>}
      <MentionIA>{mentions.ficheCulturelle}</MentionIA>
    </div>
  );
}

function LienSource({ source }: { source: SourceFiche }) {
  const t = useTranslations("contexte_culturel");
  return (
    <>
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-encre underline underline-offset-2"
      >
        {t("wikipedia", { titre: source.titre })}
        <ExternalLink aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        <span className="sr-only">{t("nouvel_onglet")}</span>
      </a>
      {source.licence && ` · ${source.licence}`}
    </>
  );
}
