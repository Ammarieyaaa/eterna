"use client";

import { Download, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton, classesBouton, LienBouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { EtatEcran } from "@/components/EtatEcran";
import { MentionIA } from "@/components/MentionIA";
import { api, BASE_API, ErreurApi } from "@/lib/api";
import { formaterTimecode } from "@/lib/recherche";
import { MENTIONS } from "@/lib/transparence";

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
          else setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Erreur inconnue." });
        },
      ),
    [url],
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
      setAction(e instanceof Error ? e.message : "Erreur inconnue.");
    }
  };
  const demander = () => agir(() => api.creer(url));
  const valider = (ficheId: string, ecarter: string[]) =>
    agir(() => api.creer(`${url}/${ficheId}/validation`, { ecarter }));
  const retirer = () => {
    if (!window.confirm("Retirer la fiche culturelle ? Plus aucune ne pourra être préparée pour cette séquence.")) return;
    void agir(() => api.creer(`${url}/retrait`));
  };

  return (
    <div className="flex flex-col gap-4 pt-6">
      {etat.etat === "non_connecte" && (
        <EtatEcran
          etat="vide"
          message="Connectez-vous avec un compte créateur pour obtenir le contexte culturel de cette séquence, sources à l'appui."
          action={
            <LienBouton
              href={`/connexion?suite=${encodeURIComponent(`/sequences/${sequenceId}`)}`}
              variante="secondaire"
              taille="petit"
            >
              Se connecter
            </LienBouton>
          }
        />
      )}
      {etat.etat === "chargement" && <EtatEcran etat="chargement" message="Chargement du contexte culturel…" />}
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
  const { fiche } = reponse;
  if (reponse.retiree) {
    return <EtatEcran etat="vide" message="L'archiveur a retiré la fiche culturelle de cette séquence." />;
  }
  if (!fiche) {
    if (!reponse.peut_demander) {
      return <EtatEcran etat="vide" message="La fiche culturelle est réservée aux comptes créateurs." />;
    }
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="max-w-[60ch] text-corps text-secondaire">
          Des repères sur les lieux, les personnes et les pratiques cités dans cette séquence (prototype). Chaque
          repère est une phrase de Wikipédia recopiée, avec le moment où le sujet est cité. Sans source, rien
          n&apos;est écrit.
        </p>
        <Bouton onClick={() => void demander()}>Préparer la fiche culturelle</Bouton>
        <MentionIA>{MENTIONS.ficheCulturelleDemande}</MentionIA>
      </div>
    );
  }
  if (fiche.statut === "en_cours") {
    return (
      <EtatEcran etat="chargement" message="Préparation de la fiche culturelle… Quelques secondes." />
    );
  }
  if (fiche.statut === "a_valider") {
    return (
      <EtatEcran
        etat="vide"
        message="Votre fiche culturelle est prête. L'archiveur de cette séquence la relit avant qu'elle vous soit montrée : revenez un peu plus tard."
        action={
          <Bouton variante="secondaire" taille="petit" onClick={actualiser}>
            Actualiser
          </Bouton>
        }
      />
    );
  }
  if (fiche.statut === "echec") {
    return (
      <EtatEcran
        etat="erreur"
        message={fiche.remarque ?? "La préparation de la fiche a échoué."}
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
            Télécharger en PDF
          </a>
          <p className="text-petit text-secondaire">
            Document émis par Eterna, protégé contre la modification. Chacun peut le contrôler avec{" "}
            <Link href="/verifier" className="underline underline-offset-2">
              Vérifier un document
            </Link>
            , en bas de chaque page.
          </p>
        </div>
      )}
      {/* Une fiche que l'archiveur a validée, même vide, n'est pas refaite : il l'a décidé. */}
      {fiche.statut === "vide" && reponse.peut_demander && !fiche.validee && (
        <Bouton variante="secondaire" taille="petit" className="self-start" onClick={() => void demander()}>
          Chercher à nouveau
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
  if (reponse.retiree && reponse.fiches.length === 0) {
    return (
      <EtatEcran
        etat="vide"
        message="Vous avez retiré la fiche culturelle : aucune ne sera plus préparée pour cette séquence."
      />
    );
  }
  if (reponse.fiches.length === 0) {
    return (
      <EtatEcran
        etat="vide"
        message="Aucun créateur n'a encore demandé de fiche culturelle pour cette séquence. Vous verrez ici chaque fiche préparée : rien n'est montré au créateur avant votre validation."
      />
    );
  }
  const aRelire = reponse.fiches.filter((f) => f.statut === "prete" && !f.validee).length;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-corps text-secondaire">
          {aRelire === 0
            ? "Toutes les fiches de cette séquence sont validées."
            : aRelire > 1
              ? `${aRelire} fiches attendent votre validation. Le créateur ne voit rien avant.`
              : "1 fiche attend votre validation. Le créateur ne voit rien avant."}
        </p>
        <Bouton variante="secondaire" taille="petit" onClick={retirer}>
          Retirer la fiche culturelle
        </Bouton>
      </div>
      {reponse.fiches.map((fiche) => (
        <section key={fiche.id} aria-label={`Fiche demandée par ${fiche.demandeur}`} className="rounded-xl bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <p className="font-narrow text-meta text-secondaire">Demandée par {fiche.demandeur}</p>
            {fiche.validee ? (
              <Badge etat="valide">Validée</Badge>
            ) : (
              fiche.statut === "prete" && <Badge etat="non-relu">À relire</Badge>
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
        <legend className="mb-3 text-corps text-encre">
          Décochez les repères qui ne conviennent pas à cette séquence.
        </legend>
        {fiche.affirmations.map((a) => (
          <div key={a.source} className="max-w-[70ch] border-b border-bordure pb-4 last:border-b-0 last:pb-0">
            <CaseACocher
              checked={!ecartes.has(a.source)}
              onChange={(e) => basculer(a.source, e.target.checked)}
              libelle={
                <span className="text-corps text-encre">
                  {a.texte} <span className="text-petit text-secondaire">(Wikipédia, « {titres.get(a.source)} »)</span>
                </span>
              }
            />
            <button
              type="button"
              onClick={() => allerA(a.debut_s)}
              className="mt-1 ms-8 text-start text-petit text-secondaire hover:text-encre"
            >
              <span className="underline underline-offset-2">Cité à {formaterTimecode(a.debut_s)}</span>{" "}
              <span className="font-parole" dir="auto">« {a.citation} »</span>
            </button>
          </div>
        ))}
      </fieldset>
      <MentionIA>{MENTIONS.ficheCulturelleARelire}</MentionIA>
      <div className="flex flex-col items-start gap-2 border-t border-bordure pt-4">
        <Bouton
          disabled={envoi}
          onClick={async () => {
            setEnvoi(true);
            await valider(fiche.id, [...ecartes]);
            setEnvoi(false);
          }}
        >
          {envoi
            ? "Validation…"
            : gardes === 0
              ? "Valider sans aucun repère"
              : `Valider la fiche (${gardes} repère${gardes > 1 ? "s" : ""})`}
        </Bouton>
        <p className="text-petit text-secondaire">
          {gardes === 0
            ? "Le créateur verra que vous avez écarté tous les repères."
            : "Le créateur verra seulement les repères cochés. La validation est inscrite au journal."}
        </p>
      </div>
    </div>
  );
}

function Fiche({ fiche, allerA }: { fiche: FicheCulturelle; allerA: (s: number) => void }) {
  if (fiche.statut !== "prete") {
    return (
      <EtatEcran etat="vide" message={fiche.remarque ?? "Pas assez de sources pour expliquer cette séquence."} />
    );
  }
  const numeros = new Map(fiche.sources.map((s, i) => [s.id, i + 1]));
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-4">
        {fiche.affirmations.map((a) => (
          <li key={a.source} className="max-w-[70ch]">
            <p className="text-corps text-encre">
              {a.texte}{" "}
              <a
                href={`#source-${fiche.id}-${a.source}`}
                className="align-super text-legende text-secondaire underline underline-offset-2"
                aria-label={`Source ${numeros.get(a.source)}`}
              >
                [{numeros.get(a.source)}]
              </a>
            </p>
            <button
              type="button"
              onClick={() => allerA(a.debut_s)}
              className="mt-1 text-start text-petit text-secondaire hover:text-encre"
            >
              <span className="underline underline-offset-2">Cité à {formaterTimecode(a.debut_s)}</span>
              {" "}
              <span className="font-parole" dir="auto">« {a.citation} »</span>
            </button>
          </li>
        ))}
      </ol>
      <div className="border-t border-bordure pt-4">
        <h3 className="text-petit font-medium text-encre">Sources</h3>
        <ol className="mt-2 flex flex-col gap-2 text-petit text-secondaire">
          {fiche.sources.map((s) => (
            <li key={s.id} id={`source-${fiche.id}-${s.id}`}>
              [{numeros.get(s.id)}] <LienSource source={s} />
            </li>
          ))}
        </ol>
      </div>
      {fiche.remarque && <p className="text-petit text-secondaire">{fiche.remarque}</p>}
      <MentionIA>{MENTIONS.ficheCulturelle}</MentionIA>
    </div>
  );
}

function LienSource({ source }: { source: SourceFiche }) {
  return (
    <>
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-encre underline underline-offset-2"
      >
        Wikipédia, « {source.titre} »
        <ExternalLink aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
        <span className="sr-only">(nouvel onglet)</span>
      </a>
      {source.licence && ` · ${source.licence}`}
    </>
  );
}
