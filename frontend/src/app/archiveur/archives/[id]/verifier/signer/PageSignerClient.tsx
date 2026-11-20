"use client";

import { Info } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { FilVerification } from "@/components/FilVerification";
import { api, ErreurApi } from "@/lib/api";
import {
  CASES_ETAPES,
  etapePrecedente,
  urlEtape,
  recapitulatif,
  texteEngagement,
  type EtatVerification,
  type SequenceAVerifier,
} from "@/lib/verification";

type Moi = { nom: string; organisation: string | null; telephone: string | null };
type Archive = { id: string; titre: string; options_ia: Record<string, unknown> };
type Donnees = { archive: Archive; verification: EtatVerification; sequences: SequenceAVerifier[]; moi: Moi };
type Code = { expire_dans_s: number; mode_demo: boolean; code: string | null; envoye_a?: string | null };

type Etat = { etat: "chargement" } | { etat: "pret"; donnees: Donnees } | { etat: "erreur"; message: string };

/** Après la signature : C11, la confirmation de publication et la preuve de la signature. */
export function urlApresSignature(archiveId: string): string {
  return `/archiveur/archives/${archiveId}/publiee`;
}

/** C10 · Dernière étape : récapitulatif, engagement, signature (case, nom, code), puis publication. */
export function PageSignerClient({ archiveId }: { archiveId: string }) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);
  const [cochees, setCochees] = useState<Set<string>>(new Set());
  const [certifie, setCertifie] = useState(false);
  const [nom, setNom] = useState("");
  const [code, setCode] = useState("");
  const [envoiCode, setEnvoiCode] = useState<Code | null>(null);
  const [erreurCode, setErreurCode] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    Promise.all([
      api.lire<Archive>(`/archives/${archiveId}`),
      api.lire<EtatVerification>(`/archives/${archiveId}/verification`),
      api.lire<SequenceAVerifier[]>(`/archives/${archiveId}/sequences`),
      api.lire<Moi>("/comptes/moi"),
    ])
      .then(([archive, verification, sequences, moi]) => {
        if (annule) return;
        setEtat({ etat: "pret", donnees: { archive, verification, sequences, moi } });
        setNom((n) => n || moi.nom);
      })
      .catch((e: unknown) => {
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [archiveId, essai]);

  const demanderCode = useCallback(async () => {
    setErreurCode(null);
    try {
      const reponse = await api.creer<Code>(`/archives/${archiveId}/signature/code`, {});
      setEnvoiCode(reponse);
      if (reponse.mode_demo && reponse.code) setCode(reponse.code);
    } catch (e) {
      setErreurCode(e instanceof Error ? e.message : "Le code n'a pas pu être envoyé.");
    }
  }, [archiveId]);

  if (etat.etat === "chargement") return <Squelette />;
  if (etat.etat === "erreur") {
    return (
      <EtatEcran
        etat="erreur"
        message={etat.message}
        reessayer={() => setEssai((n) => n + 1)}
        className="mx-auto max-w-[1100px]"
      />
    );
  }

  const { archive, verification, sequences, moi } = etat.donnees;

  if (verification.statut_archive !== "a_verifier") {
    const message =
      verification.statut_archive === "publiee"
        ? "Cette archive est déjà signée et publiée."
        : "Cette archive n'est pas encore prête à signer : sa préparation par l'IA doit d'abord se terminer.";
    return (
      <div className="mx-auto max-w-[1100px]">
        <EtatEcran
          etat="vide"
          message={message}
          action={
            <LienBouton href="/archiveur/archives" variante="secondaire" taille="petit">
              Retour à mes archives
            </LienBouton>
          }
        />
      </div>
    );
  }

  // Étapes requises pas encore validées : sous-titres à relire dans C7, les autres cochées ici (C5, C6, C8, C9 en P1).
  const aValider = verification.etapes.filter((e) => e.requise && !e.validee);
  const aCocher = aValider.filter((e) => e.etape !== "sous_titres");
  const sousTitresARelire = aValider.find((e) => e.etape === "sous_titres");
  const recap = recapitulatif(sequences);
  const options = archive.options_ia ?? {};
  const sansSequence = sequences.length === 0;
  const pret =
    !envoi &&
    !sansSequence &&
    !sousTitresARelire &&
    aCocher.every((e) => cochees.has(e.etape)) &&
    certifie &&
    nom.trim() !== "" &&
    /^\d{6}$/.test(code);

  async function signer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const etapes = aCocher.map((x) => x.etape);
      if (etapes.length) await api.creer(`/archives/${archiveId}/verification`, { etapes });
      await api.creer(`/archives/${archiveId}/signature`, { certifie, nom_complet: nom.trim(), code });
      router.push(urlApresSignature(archiveId));
    } catch (x) {
      setEnvoi(false);
      setErreur(messageSignature(x, verification));
    }
  }

  return (
    <form onSubmit={signer} noValidate className="mx-auto max-w-[1100px]">
      <FilVerification titreArchive={archive.titre} etapes={verification.etapes} actuelle="signature" />

      <h1 className="mt-10 text-h1 font-semibold">Signez et publiez</h1>
      <p className="mt-2 text-corps-large text-secondaire">
        Votre signature confirme que vous avez tout vérifié. Elle engage votre responsabilité.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section aria-labelledby="titre-recap" className="rounded-xl border border-bordure bg-surface p-6">
            <h2 id="titre-recap" className="text-h3 font-semibold">
              Ce que vous publiez
            </h2>
            <dl className="mt-3 flex flex-col">
              <Ligne terme="Séquences publiées" valeur={String(recap.publiees)} />
              <Ligne
                terme="Séquences bloquées"
                valeur={recap.bloquees ? `${recap.bloquees}, accord manquant` : "aucune"}
              />
              {options.titres !== false && (
                <Ligne
                  terme="Titres et descriptions"
                  valeur={
                    verification.etapes.some((e) => e.etape === "titres" && e.validee) ? "relus" : "à confirmer ci-dessous"
                  }
                />
              )}
              <Ligne terme="Prix" valeur={recap.prix ? `fixés par vous, ${recap.prix}` : "aucun : usage éducatif seulement"} />
              <Ligne terme="Usages" valeur={recap.usages} />
            </dl>
          </section>

          {(aCocher.length > 0 || sousTitresARelire) && (
            <fieldset className="rounded-xl border border-bordure bg-surface p-6">
              <legend className="sr-only">Vérifications à confirmer</legend>
              <h2 aria-hidden="true" className="text-h3 font-semibold">
                Vos vérifications
              </h2>
              <p className="mt-2 text-petit text-secondaire">
                Cochez chaque étape que vous avez vérifiée. Aucune n&apos;est validée à votre place.
              </p>
              <div className="mt-4 flex flex-col gap-3">
                {aCocher.map((e) => (
                  <CaseACocher
                    key={e.etape}
                    libelle={CASES_ETAPES[e.etape] ?? `J'ai vérifié : ${e.libelle}`}
                    aide={e.detail ?? undefined}
                    checked={cochees.has(e.etape)}
                    onChange={(x) =>
                      setCochees((s) => {
                        const suite = new Set(s);
                        if (x.target.checked) suite.add(e.etape);
                        else suite.delete(e.etape);
                        return suite;
                      })
                    }
                  />
                ))}
                {sousTitresARelire && (
                  <p className="text-petit text-erreur">
                    Sous-titres : {sousTitresARelire.detail ?? "à relire."}{" "}
                    <Link
                      href={`/archiveur/archives/${archiveId}/verifier/sous-titres`}
                      className="text-encre underline"
                    >
                      Relire les sous-titres
                    </Link>
                  </p>
                )}
              </div>
            </fieldset>
          )}

          <section aria-labelledby="titre-engagement" className="rounded-xl bg-surface p-6">
            <h2 id="titre-engagement" className="text-petit text-secondaire">
              Votre engagement
            </h2>
            <p className="mt-3 font-parole text-parole text-encre">
              {texteEngagement({
                nom,
                organisation: moi.organisation,
                nombre: recap.publiees,
                titres: options.titres !== false,
                sousTitres: verification.etapes.some((e) => e.etape === "sous_titres" && e.requise),
                prix: recap.prix !== null,
              })}
            </p>
          </section>
        </div>

        <section aria-labelledby="titre-signature" className="flex flex-col gap-4 self-start rounded-xl border border-bordure bg-surface p-6">
          <h2 id="titre-signature" className="text-h3 font-semibold">
            Votre signature
          </h2>
          <CaseACocher
            libelle="Je certifie l'exactitude de ces informations"
            checked={certifie}
            onChange={(e) => setCertifie(e.target.checked)}
          />
          <Champ libelle="Votre nom complet" value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="name" />

          {envoiCode?.mode_demo && (
            <p role="status" className="flex items-start gap-2 rounded-lg bg-surface p-3 text-petit text-encre">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <span>
                Mode démo : code simulé, aucun e-mail envoyé. Code : <strong className="font-semibold">{envoiCode.code}</strong>
              </span>
            </p>
          )}
          {envoiCode?.envoye_a && (
            <p role="status" className="flex items-start gap-2 rounded-lg bg-surface p-3 text-petit text-encre">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <span>
                Code envoyé par e-mail à {envoiCode.envoye_a}. Il est valable 10 minutes.
              </span>
            </p>
          )}
          <Champ
            libelle={envoiCode?.envoye_a ? `Code reçu par e-mail (${envoiCode.envoye_a})` : "Code reçu par e-mail"}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            erreur={erreurCode ?? undefined}
          />
          <button
            type="button"
            onClick={demanderCode}
            className="self-start text-petit text-encre underline hover:no-underline"
          >
            {envoiCode ? "Renvoyer le code" : "Recevoir le code"}
          </button>

          <p className="text-petit text-secondaire">
            Une attestation datée et signée sera créée et gardée dans l&apos;historique de l&apos;archive.
          </p>
          {sansSequence && (
            <p className="text-petit text-erreur">
              Aucune séquence à publier : le découpage n&apos;a encore rien proposé. Il n&apos;y a rien à signer pour
              l&apos;instant.
            </p>
          )}
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
          <Bouton type="submit" disabled={!pret} className="w-full">
            {envoi ? "Signature en cours…" : "Signer et publier"}
          </Bouton>
        </section>
      </div>

      <div className="mt-8">
        <LienBouton
          href={urlEtape(archiveId, etapePrecedente(verification.etapes, "signature") ?? "sequences")}
          variante="secondaire"
        >
          Étape précédente
        </LienBouton>
      </div>
    </form>
  );
}

/** Message de l'API, avec les étapes manquantes en clair pour un 409. */
function messageSignature(erreur: unknown, verification: EtatVerification): string {
  if (erreur instanceof ErreurApi) {
    const detail = (erreur.details as { detail?: unknown } | null)?.detail as
      | { message?: string; etapes_manquantes?: string[] }
      | string
      | undefined;
    if (erreur.statut === 409 && detail && typeof detail === "object") {
      const noms = (detail.etapes_manquantes ?? []).map(
        (e) => verification.etapes.find((x) => x.etape === e)?.libelle ?? e,
      );
      return noms.length ? `${detail.message ?? "Signature impossible."} À valider : ${noms.join(", ")}.` : (detail.message ?? erreur.message);
    }
    return erreur.message;
  }
  return erreur instanceof Error ? erreur.message : "La signature a échoué.";
}

function Ligne({ terme, valeur }: { terme: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-corps text-secondaire">{terme}</dt>
      <dd className="text-right text-corps text-encre">{valeur}</dd>
    </div>
  );
}

function Squelette() {
  return (
    <div role="status" aria-label="Chargement de la signature" className="mx-auto max-w-[1100px]">
      <div className="h-4 w-1/3 rounded bg-surface" />
      <div className="mt-6 h-6 w-2/3 rounded bg-surface" />
      <div className="mt-10 h-10 w-1/3 rounded bg-surface" />
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_420px]">
        <div className="h-64 rounded-xl bg-surface" />
        <div className="h-64 rounded-xl bg-surface" />
      </div>
    </div>
  );
}
