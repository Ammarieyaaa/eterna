"use client";

import { Check, Lock, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import {
  ArchiveNonModifiable,
  CadreEtape,
  EtatVerificationEcran,
  useVerification,
} from "@/components/EtapeVerification";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { etapeSuivante, minutesSecondes, urlEtape } from "@/lib/verification";

export type StatutAccord = "accord" | "manquant" | "refuse";
type Personne = { id?: string; description: string; statut: StatutAccord };
type Moi = { nom: string; organisation: string | null };
type Archive = { droits_detenus?: boolean; education_gratuite?: boolean };

const STATUTS: Array<{ valeur: StatutAccord; libelle: string }> = [
  { valeur: "accord", libelle: "Accord signé" },
  { valeur: "manquant", libelle: "Accord manquant" },
  { valeur: "refuse", libelle: "Refus" },
];

/** Règles 3 et 4 : ce qu'Eterna n'autorise jamais, quel que soit l'accord. */
export const TOUJOURS_INTERDIT = [
  "Cloner ou imiter la voix des personnes",
  "Doubler dans une autre langue",
  "Entraîner une IA avec ces images",
];

/** Une séquence reste bloquée tant qu'une personne filmée n'a pas donné son accord (même règle que l'API). */
export function bloquee(personnes: Personne[]): boolean {
  return personnes.some((p) => p.statut !== "accord");
}

/** C8 · Détenteur des droits, personnes filmées et leur accord par séquence, ce qui reste toujours interdit. */
export function PageDroitsClient({ archiveId }: { archiveId: string }) {
  const router = useRouter();
  const { etat, recharger } = useVerification(archiveId);
  const [moi, setMoi] = useState<Moi | null>(null);
  const [personnes, setPersonnes] = useState<Record<string, Personne[]>>({});
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api.lire<Moi>("/comptes/moi").then(setMoi).catch(() => setMoi(null));
  }, []);

  useEffect(() => {
    if (etat.etat !== "pret") return;
    setPersonnes(
      Object.fromEntries(
        etat.donnees.sequences.map((s) => [
          s.id,
          s.accords.map((a) => ({ id: a.id, description: a.description ?? "", statut: a.statut as StatutAccord })),
        ]),
      ),
    );
  }, [etat]);

  if (etat.etat !== "pret") return <EtatVerificationEcran etat={etat} recharger={recharger} />;
  const { archive, verification, sequences } = etat.donnees;
  if (verification.statut_archive !== "a_verifier") return <ArchiveNonModifiable statut={verification.statut_archive} />;

  const droitsDetenus = (archive as Archive).droits_detenus !== false;
  const educationGratuite = (archive as Archive).education_gratuite !== false;
  const usagesAutorises = [
    "Documentaire",
    ...(educationGratuite ? ["Éducation et recherche, gratuit"] : []),
    "Réseaux sociaux",
  ];
  const nbBloquees = sequences.filter((s) => bloquee(personnes[s.id] ?? [])).length;
  const descriptionsVides = Object.values(personnes).some((l) => l.some((p) => !p.description.trim()));

  function changer(sequenceId: string, index: number, modif: Partial<Personne>) {
    setPersonnes((x) => ({
      ...x,
      [sequenceId]: (x[sequenceId] ?? []).map((p, i) => (i === index ? { ...p, ...modif } : p)),
    }));
  }

  async function valider() {
    setOccupe(true);
    setErreur(null);
    try {
      for (const s of sequences) {
        await api.modifier(`/sequences/${s.id}/accords`, {
          personnes: (personnes[s.id] ?? []).map((p) => ({
            ...(p.id ? { id: p.id } : {}),
            description: p.description.trim(),
            statut: p.statut,
          })),
        });
      }
      await api.creer(`/archives/${archiveId}/verification`, { etapes: ["droits"] });
      router.push(urlEtape(archiveId, etapeSuivante(verification.etapes, "droits")));
    } catch (e) {
      setOccupe(false);
      setErreur(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    }
  }

  return (
    <CadreEtape
      etape="droits"
      titre="Confirmez les droits et les accords"
      intro="Ces informations valent pour toute l'archive. Une séquence sans accord reste bloquée."
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            {sequences.length - nbBloquees} séquence{sequences.length - nbBloquees > 1 ? "s" : ""} publiable
            {sequences.length - nbBloquees > 1 ? "s" : ""}, {nbBloquees} bloquée{nbBloquees > 1 ? "s" : ""}
          </span>
          <Bouton onClick={valider} disabled={occupe || !droitsDetenus || descriptionsVides || sequences.length === 0}>
            {occupe ? "Enregistrement…" : "Valider et continuer"}
          </Bouton>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <section aria-labelledby="titre-detenteur" className="rounded-xl border border-bordure bg-surface p-6">
          <h2 id="titre-detenteur" className="text-h3 font-semibold">
            Détenteur des droits
          </h2>
          <dl className="mt-3">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-corps text-secondaire">Détenteur</dt>
              <dd className="text-corps text-encre">{moi?.organisation ?? moi?.nom ?? "…"}</dd>
            </div>
            {moi?.organisation && (
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-corps text-secondaire">Représenté par</dt>
                <dd className="text-corps text-encre">{moi.nom}</dd>
              </div>
            )}
          </dl>
          {!droitsDetenus && (
            <p role="alert" className="mt-3 text-petit text-erreur">
              Au dépôt, vous n&apos;avez pas confirmé détenir les droits de cette archive : elle ne peut pas être publiée.
            </p>
          )}
        </section>

        <section aria-labelledby="titre-personnes" className="rounded-xl border border-bordure bg-surface p-6">
          <h2 id="titre-personnes" className="text-h3 font-semibold">
            Personnes filmées
          </h2>
          {sequences.length === 0 ? (
            <EtatEcran etat="vide" message="Aucune séquence pour l'instant." className="mt-4" />
          ) : (
            <div className="mt-4 flex flex-col divide-y divide-bordure">
              {sequences.map((s) => {
                const liste = personnes[s.id] ?? [];
                return (
                  <div key={s.id} className="py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-corps font-medium">
                        Séquence {s.numero}
                        <span className="ms-2 font-narrow text-meta text-secondaire">
                          {minutesSecondes(s.debut_s ?? 0)} à {minutesSecondes(s.fin_s ?? 0)}
                        </span>
                      </h3>
                      <button
                        type="button"
                        className="text-petit text-encre underline hover:no-underline"
                        onClick={() =>
                          setPersonnes((x) => ({
                            ...x,
                            [s.id]: [...(x[s.id] ?? []), { description: "", statut: "manquant" }],
                          }))
                        }
                      >
                        Ajouter une personne<span className="sr-only"> à la séquence {s.numero}</span>
                      </button>
                    </div>
                    {liste.length === 0 && (
                      <p className="mt-2 text-petit text-secondaire">Personne d&apos;identifiable dans cette séquence.</p>
                    )}
                    {liste.map((p, i) => (
                      <div key={p.id ?? `nouvelle-${i}`} className="mt-3 grid items-center gap-3 sm:grid-cols-[1fr_200px_auto]">
                        <input
                          aria-label={`Personne ${i + 1} de la séquence ${s.numero}`}
                          placeholder="Par exemple : vendeuse d'épices"
                          value={p.description}
                          maxLength={500}
                          onChange={(e) => changer(s.id, i, { description: e.target.value })}
                          className="h-10 rounded-lg border border-bordure-forte px-3 text-corps"
                        />
                        <select
                          aria-label={`Accord de la personne ${i + 1}, séquence ${s.numero}`}
                          value={p.statut}
                          onChange={(e) => changer(s.id, i, { statut: e.target.value as StatutAccord })}
                          className={cx(
                            "h-10 rounded-lg border px-3 text-corps",
                            p.statut === "accord" ? "border-bordure-forte" : "border-erreur text-erreur",
                          )}
                        >
                          {STATUTS.map((st) => (
                            <option key={st.valeur} value={st.valeur}>
                              {st.libelle}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="text-petit text-secondaire underline hover:text-encre"
                          onClick={() => setPersonnes((x) => ({ ...x, [s.id]: (x[s.id] ?? []).filter((_, j) => j !== i) }))}
                        >
                          Retirer<span className="sr-only"> la personne {i + 1}</span>
                        </button>
                      </div>
                    ))}
                    {bloquee(liste) && (
                      <p className="mt-3 flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-petit text-encre">
                        <Lock aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
                        La séquence {s.numero} restera bloquée tant qu&apos;un accord manque.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section aria-labelledby="titre-usages" className="rounded-xl border border-bordure bg-surface p-6">
            <h2 id="titre-usages" className="text-h3 font-semibold">
              Usages autorisés
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {usagesAutorises.map((u) => (
                <li key={u} className="flex items-center gap-2 text-corps">
                  <Check aria-hidden="true" className="size-4 text-succes" strokeWidth={2} />
                  {u}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-petit text-secondaire">
              Documentaire et réseaux sociaux : seulement pour les séquences auxquelles vous donnez un prix (étape suivante).
              {!educationGratuite && " Vous avez refusé la licence éducation gratuite au dépôt."}
            </p>
          </section>
          <section aria-labelledby="titre-interdit" className="rounded-xl bg-surface p-6">
            <h2 id="titre-interdit" className="text-h3 font-semibold">
              Toujours interdit
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {TOUJOURS_INTERDIT.map((t) => (
                <li key={t} className="flex items-center gap-2 text-corps">
                  <X aria-hidden="true" className="size-4 text-erreur" strokeWidth={2} />
                  {t}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      {erreur && (
        <p role="alert" className="mt-4 text-petit text-erreur">
          {erreur}
        </p>
      )}
    </CadreEtape>
  );
}
