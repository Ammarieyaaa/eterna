"use client";

import { Check, Info } from "lucide-react";
import { EnTeteParcours } from "@/components/EnTeteParcours";
import Link from "next/link";
import { LienDocument } from "@/components/LienDocument";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ, classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import {
  AVANTAGES_COMMUNS,
  dureeLicence,
  majuscule,
  USAGES_LICENCE,
  type Devis,
  type Licence,
  type Usage,
} from "@/lib/licences";
import {
  formaterPrix,
  formaterTimecode,
  type FicheSequence,
} from "@/lib/recherche";

type Chargement =
  | { etat: "chargement" }
  | { etat: "pret"; fiche: FicheSequence; devis: Partial<Record<Usage, Devis>> }
  | { etat: "erreur"; message: string };

/** Après le choix de la licence : paiement simulé (B5), puis confirmation (B6). */
export function urlPaiement(licenceId: string): string {
  return `/paiement/${licenceId}`;
}

/** B4 · Usage, récapitulatif venu de l'API (prix et partage), conditions, paiement simulé ou demande éducation. */
export function PageLicenceClient({
  sequenceId,
  connecte,
  usageInitial = "documentaire",
}: {
  sequenceId: string;
  connecte: boolean;
  usageInitial?: Usage;
}) {
  const router = useRouter();
  const [chargement, setChargement] = useState<Chargement>({
    etat: "chargement",
  });
  const [essai, setEssai] = useState(0);
  const [usage, setUsage] = useState<Usage>(usageInitial);
  const [conditions, setConditions] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Fiche de la séquence, puis un devis par usage (prix des options et récapitulatif viennent de l'API).
  useEffect(() => {
    let annule = false;
    setChargement({ etat: "chargement" });
    api
      .lire<FicheSequence>(`/sequences/${sequenceId}`)
      .then(async (fiche) => {
        const devis: Partial<Record<Usage, Devis>> = {};
        await Promise.all(
          USAGES_LICENCE.map(async ({ usage: u }) => {
            try {
              devis[u] = await api.creer<Devis>("/licences/devis", {
                sequence_id: sequenceId,
                usage: u,
              });
            } catch {
              // Usage indisponible (pas de prix fixé par l'archiveur) : l'option est désactivée.
            }
          }),
        );
        if (annule) return;
        setChargement({ etat: "pret", fiche, devis });
        setUsage((actuel) =>
          devis[actuel]
            ? actuel
            : (USAGES_LICENCE.find((x) => devis[x.usage])?.usage ?? actuel),
        );
      })
      .catch((e: unknown) => {
        if (annule) return;
        const message =
          e instanceof ErreurApi && e.code === "introuvable"
            ? "Cette séquence n'est pas disponible."
            : e instanceof Error
              ? e.message
              : "Le chargement a échoué.";
        setChargement({ etat: "erreur", message });
      });
    return () => {
      annule = true;
    };
  }, [sequenceId, essai]);

  // Devis à jour à chaque changement d'usage.
  useEffect(() => {
    if (chargement.etat !== "pret") return;
    let annule = false;
    api
      .creer<Devis>("/licences/devis", { sequence_id: sequenceId, usage })
      .then((d) => {
        if (annule) return;
        setChargement((c) =>
          c.etat === "pret" ? { ...c, devis: { ...c.devis, [usage]: d } } : c,
        );
      })
      .catch(() => undefined);
    return () => {
      annule = true;
    };
    // Seul le changement d'usage déclenche un nouveau devis.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usage, sequenceId]);

  if (chargement.etat === "chargement") return <Squelette />;
  if (chargement.etat === "erreur") {
    return (
      <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16">
        <EtatEcran
          etat="erreur"
          message={chargement.message}
          reessayer={() => setEssai((n) => n + 1)}
        />
      </div>
    );
  }

  const { fiche, devis } = chargement;
  const choisi = devis[usage];
  const disponibles = USAGES_LICENCE.filter((u) => devis[u.usage]);
  const pageActuelle = `/sequences/${sequenceId}/licence`;

  function exigerConnexion(): boolean {
    if (connecte) return true;
    router.push(`/connexion?suite=${encodeURIComponent(pageActuelle)}`);
    return false;
  }

  async function payer() {
    if (!conditions || !choisi || !exigerConnexion()) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const licence = await api.creer<Licence>("/licences", {
        sequence_id: sequenceId,
        usage,
        conditions_acceptees: true,
      });
      // B5 : la page de paiement (simulé, annoncé à l'écran) puis la confirmation B6.
      router.push(urlPaiement(licence.id));
    } catch (e) {
      setEnvoi(false);
      setErreur(
        e instanceof ErreurApi && e.code === "interdit"
          ? "Seul un compte créateur peut obtenir une licence."
          : e instanceof Error
            ? e.message
            : "La licence n'a pas pu être créée.",
      );
    }
  }

  return (
    <div className="pb-24">
      <EnTeteParcours
        retour={{
          href: `/sequences/${sequenceId}`,
          libelle: "Retour à la séquence",
        }}
        titre="Choisir votre licence"
        sequence={{
          titre: fiche.titre,
          detail: `déposé par ${fiche.archiveur}`,
          vignette: fiche.vignette,
        }}
        etape={0}
      />
      <div className="mx-auto max-w-[1440px] px-6 lg:px-16">
        {disponibles.length === 0 ? (
          <EtatEcran
            etat="vide"
            className="mt-8"
            message="Aucune licence n'est proposée pour cette séquence pour l'instant : son archiveur n'a pas encore fixé de prix."
          />
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
            <div className="flex min-w-0 flex-col gap-4">
              <fieldset>
                <legend className="text-h3 font-semibold">
                  Pour quel usage ?
                </legend>
                <div className="mt-4 flex flex-col gap-3">
                  {USAGES_LICENCE.map((u) => {
                    const d = devis[u.usage];
                    const actif = u.usage === usage;
                    return (
                      <label
                        key={u.usage}
                        className={cx(
                          "flex cursor-pointer items-center gap-4 rounded-xl border px-5 py-4",
                          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-encre",
                          actif ? "border-encre bg-surface" : "border-bordure",
                          !d && "cursor-not-allowed opacity-50",
                        )}
                      >
                        <input
                          type="radio"
                          name="usage"
                          value={u.usage}
                          checked={actif}
                          disabled={!d}
                          onChange={() => setUsage(u.usage)}
                          className="size-5 accent-encre"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-corps font-medium text-encre">
                            {u.libelle}
                          </span>
                          <span className="block text-petit text-secondaire">
                            {!d && u.usage === "education" && fiche.gratuit_education === false
                              ? "L'archiveur ne propose pas de licence éducation gratuite pour cette séquence."
                              : u.aide}
                          </span>
                        </span>
                        <span className="text-corps text-encre">
                          {!d
                            ? !d && u.usage === "education" && fiche.gratuit_education === false
                              ? "Non proposée"
                              : "Indisponible"
                            : d.prix_millimes === 0
                              ? "Gratuit"
                              : formaterPrix(d.prix_millimes)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {choisi && (
                <section
                  aria-labelledby="titre-comprend"
                  className="rounded-xl bg-surface p-6"
                >
                  <h2
                    id="titre-comprend"
                    className="text-corps font-medium text-encre"
                  >
                    Ce que comprend cette licence
                  </h2>
                  <ul className="mt-3 flex flex-col gap-2.5">
                    {[
                      ...(USAGES_LICENCE.find((u) => u.usage === usage)
                        ?.avantages ?? []),
                      dureeLicence(choisi.debut, choisi.fin)
                        ? `Pendant ${dureeLicence(choisi.debut, choisi.fin)}, dans le ${choisi.territoire}`
                        : `Dans le ${choisi.territoire}`,
                      ...AVANTAGES_COMMUNS,
                    ].map((texte) => (
                      <li
                        key={texte}
                        className="flex items-start gap-3 text-corps text-encre"
                      >
                        <Check
                          aria-hidden="true"
                          className="mt-0.5 size-4 shrink-0 text-succes"
                          strokeWidth={2}
                        />
                        {texte}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {usage === "education" && (
                <FormulaireEducation
                  sequenceId={sequenceId}
                  exigerConnexion={exigerConnexion}
                />
              )}
            </div>

            {choisi && (
              <aside
                aria-labelledby="titre-recap"
                className="self-start rounded-xl border border-bordure p-7"
              >
                <h2 id="titre-recap" className="text-h3 font-semibold">
                  Récapitulatif
                </h2>
                <div className="mt-4 flex items-center gap-4 border-b border-bordure pb-4">
                  <div
                    aria-hidden="true"
                    className="aspect-[16/9] w-24 shrink-0 rounded-md bg-sureleve"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-corps font-medium text-encre">
                      {fiche.titre}
                    </p>
                    <p className="font-narrow text-meta text-secondaire">
                      de 0:00 à {formaterTimecode(fiche.duree_s)}
                    </p>
                  </div>
                </div>
                <dl className="border-b border-bordure py-3">
                  <LigneRecap
                    terme="Usage"
                    valeur={
                      USAGES_LICENCE.find((u) => u.usage === usage)?.libelle ??
                      usage
                    }
                  />
                  <LigneRecap
                    terme="Durée"
                    valeur={
                      dureeLicence(choisi.debut, choisi.fin) ?? "Sans limite"
                    }
                  />
                  <LigneRecap
                    terme="Territoire"
                    valeur={majuscule(choisi.territoire)}
                  />
                </dl>
                <div className="flex items-baseline justify-between pt-4">
                  <span className="text-corps font-medium text-encre">
                    Total
                  </span>
                  <span className="text-h2 font-semibold text-encre">
                    {choisi.prix_millimes === 0
                      ? "Gratuit"
                      : formaterPrix(choisi.prix_millimes)}
                  </span>
                </div>
                {choisi.prix_millimes > 0 && (
                  <p className="mt-2 text-petit text-secondaire">
                    dont {formaterPrix(choisi.part_archiveur_millimes)} pour{" "}
                    {fiche.archiveur} et{" "}
                    {formaterPrix(choisi.part_eterna_millimes)} pour Eterna
                  </p>
                )}

                {usage !== "education" && (
                  <>
                    <p className="mt-4 flex items-start gap-2 rounded-lg bg-surface p-3 text-petit text-encre">
                      <Info
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0"
                        strokeWidth={1.75}
                      />
                      Paiement simulé pour la démo : aucune somme n&apos;est
                      prélevée.
                    </p>
                    <CaseACocher
                      className="mt-4"
                      libelle={
                        <>
                          J&apos;accepte les{" "}
                          <LienDocument
                            document="conditions"
                            className="underline hover:no-underline"
                          >
                            conditions de la licence
                          </LienDocument>
                        </>
                      }
                      checked={conditions}
                      onChange={(e) => setConditions(e.target.checked)}
                    />
                    {erreur && (
                      <p role="alert" className="mt-3 text-petit text-erreur">
                        {erreur}
                      </p>
                    )}
                    <Bouton
                      className="mt-4 w-full"
                      disabled={!conditions || envoi}
                      onClick={payer}
                    >
                      {envoi ? "Un instant…" : "Continuer vers le paiement"}
                    </Bouton>
                  </>
                )}
                {usage === "education" && (
                  <p className="mt-4 text-petit text-secondaire">
                    Gratuit sur justificatif : remplissez la demande à gauche.
                    L&apos;équipe Eterna la vérifie.
                  </p>
                )}
              </aside>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Demande de licence éducation : justificatif vérifié par l'équipe (D2). */
function FormulaireEducation({
  sequenceId,
  exigerConnexion,
}: {
  sequenceId: string;
  exigerConnexion: () => boolean;
}) {
  const idProjet = useId();
  const idFichier = useId();
  const [etablissement, setEtablissement] = useState("");
  const [choixStatut, setChoixStatut] = useState("");
  const [autreStatut, setAutreStatut] = useState("");
  const statut = choixStatut === AUTRE ? autreStatut : choixStatut;
  const idStatut = useId();
  const [projet, setProjet] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoyee, setEnvoyee] = useState<string | null>(null);
  const pret = etablissement.trim() && statut.trim() && projet.trim() && !envoi;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret || !exigerConnexion()) return;
    setEnvoi(true);
    setErreur(null);
    const corps = new FormData();
    corps.append("sequence_id", sequenceId);
    corps.append("etablissement", etablissement.trim());
    corps.append("statut_personne", statut.trim());
    corps.append("projet", projet.trim());
    if (fichier) corps.append("justificatif", fichier);
    try {
      const demande = await api.creer<{ id: string }>(
        "/licences/education",
        corps,
      );
      setEnvoyee(demande.id);
    } catch (x) {
      setErreur(
        x instanceof Error ? x.message : "La demande n'a pas pu être envoyée.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  if (envoyee) {
    return (
      <div role="status" className="rounded-xl border border-bordure p-6">
        <p className="text-corps font-medium text-encre">Demande envoyée.</p>
        <p className="mt-1 text-petit text-secondaire">
          L&apos;équipe Eterna vérifie votre justificatif. La licence éducation
          vous sera accordée après cette vérification.
        </p>
        <Link
          href={`/demandes/${envoyee}`}
          className="mt-3 inline-block text-petit text-encre underline"
        >
          Suivre ma demande
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={envoyer}
      className="flex flex-col gap-4 rounded-xl border border-bordure p-6"
      noValidate
    >
      <h2 className="text-h3 font-semibold">Votre justificatif</h2>
      <Champ
        libelle="Établissement"
        value={etablissement}
        onChange={(e) => setEtablissement(e.target.value)}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor={idStatut} className="text-petit font-medium text-encre">
          Votre statut
        </label>
        <select
          id={idStatut}
          value={choixStatut}
          onChange={(e) => setChoixStatut(e.target.value)}
          className={classesSaisie}
        >
          <option value="" disabled>
            Choisissez votre statut
          </option>
          {STATUTS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value={AUTRE}>Autre</option>
        </select>
      </div>
      {choixStatut === AUTRE && (
        <Champ
          libelle="Précisez votre statut"
          value={autreStatut}
          maxLength={100}
          onChange={(e) => setAutreStatut(e.target.value)}
        />
      )}
      <div className="flex flex-col gap-1.5">
        <label htmlFor={idProjet} className="text-petit font-medium text-encre">
          Cours ou projet
        </label>
        <textarea
          id={idProjet}
          rows={3}
          value={projet}
          onChange={(e) => setProjet(e.target.value)}
          className={cx(classesSaisie, "h-auto py-3")}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-petit font-medium text-encre">Justificatif</span>
        <input
          id={idFichier}
          type="file"
          accept=".pdf,image/jpeg,image/png"
          onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
          className="peer sr-only"
        />
        <label
          htmlFor={idFichier}
          className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-dashed border-bordure-forte px-4 py-4 hover:bg-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-encre"
        >
          <span className="min-w-0">
            <span className="block truncate text-corps text-encre">
              {fichier
                ? fichier.name
                : "Carte d'étudiant, attestation de l'établissement…"}
            </span>
            <span className="block text-petit text-secondaire">
              {fichier
                ? `${(fichier.size / 1_000_000).toFixed(1).replace(".", ",")} Mo`
                : "PDF, JPEG ou PNG, 10 Mo au plus"}
            </span>
          </span>
          <span className="shrink-0 rounded-full border border-bordure-forte bg-fond px-4 py-2 text-petit font-medium text-encre">
            {fichier ? "Changer" : "Choisir un fichier"}
          </span>
        </label>
      </div>
      {erreur && (
        <p role="alert" className="text-petit text-erreur">
          {erreur}
        </p>
      )}
      <Bouton type="submit" disabled={!pret} className="self-start">
        {envoi ? "Envoi…" : "Envoyer ma demande"}
      </Bouton>
    </form>
  );
}

const AUTRE = "__autre__";
const STATUTS = [
  "Enseignant ou enseignante",
  "Étudiant ou étudiante",
  "Chercheur ou chercheuse",
  "Bibliothécaire ou documentaliste",
  "Médiateur ou médiatrice culturelle",
  "Association éducative",
];

function LigneRecap({ terme, valeur }: { terme: string; valeur: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-corps text-secondaire">{terme}</dt>
      <dd className="text-right text-corps text-encre">{valeur}</dd>
    </div>
  );
}

function Squelette() {
  return (
    <div
      role="status"
      aria-label="Chargement de la licence"
      className="mx-auto max-w-[1440px] px-6 pt-10 pb-24 lg:px-16"
    >
      <div className="h-4 w-40 rounded bg-surface" />
      <div className="mt-5 h-10 w-1/3 rounded bg-surface" />
      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-surface" />
          ))}
        </div>
        <div className="h-80 rounded-xl bg-surface" />
      </div>
    </div>
  );
}
