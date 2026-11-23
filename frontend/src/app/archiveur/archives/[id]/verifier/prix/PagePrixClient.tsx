"use client";

import { Info, Lock } from "lucide-react";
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
import { formaterPrix } from "@/lib/recherche";
import { estBloquee, etapeSuivante, urlEtape } from "@/lib/verification";
import { MENTIONS } from "@/lib/transparence";

type Ligne = { prix: string; valide: boolean };

/** « 90 », « 90,5 » ou « 90 DT » → 90000 millimes ; null si illisible. */
export function millimes(texte: string): number | null {
  const t = texte.replace(/\s|DT/gi, "").replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(t)) return null;
  return Math.round(Number(t) * 1000);
}

/**
 * Estimation affichée pendant la saisie, avec la même formule que l'API (part de l'archiveur arrondie
 * à l'entier inférieur). Le montant officiel de chaque licence est toujours calculé par l'API.
 */
export function partArchiveur(prix: number): number {
  return Math.floor((prix * 70) / 100);
}

/** C9 · L'archiveur fixe le prix documentaire de chaque séquence publiable et le valide. */
export function PagePrixClient({ archiveId }: { archiveId: string }) {
  const router = useRouter();
  const { etat, recharger } = useVerification(archiveId);
  const [lignes, setLignes] = useState<Record<string, Ligne>>({});
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (etat.etat !== "pret") return;
    setLignes(
      Object.fromEntries(
        etat.donnees.sequences.map((s) => [
          s.id,
          {
            prix: s.prix_documentaire_millimes ? String(s.prix_documentaire_millimes / 1000).replace(".", ",") : "",
            valide: s.validations.includes("prix"),
          },
        ]),
      ),
    );
  }, [etat]);

  if (etat.etat !== "pret") return <EtatVerificationEcran etat={etat} recharger={recharger} />;
  const { verification, sequences } = etat.donnees;
  if (verification.statut_archive !== "a_verifier") return <ArchiveNonModifiable statut={verification.statut_archive} />;

  const publiables = sequences.filter((s) => !estBloquee(s));
  const bloquees = sequences.length - publiables.length;
  const validees = publiables.filter((s) => lignes[s.id]?.valide).length;
  const pret = publiables.length > 0 && validees === publiables.length;
  // P-05 : proposition de l'IA, affichée à côté du prix ; l'archiveur décide (règle 8).
  const avecProposition = sequences.some((s) => s.prix_propose);
  const colonnes = avecProposition ? 4 : 3;

  async function passerALaSignature() {
    setOccupe(true);
    setErreur(null);
    try {
      for (const s of sequences) {
        const l = lignes[s.id];
        const prix = l ? millimes(l.prix) : null;
        await api.modifier(`/sequences/${s.id}`, {
          ...(prix !== null ? { prix_documentaire_millimes: prix } : {}),
          // Une séquence bloquée n'est pas vendue : sa validation de prix n'engage à rien.
          valide: { prix: estBloquee(s) ? true : Boolean(l?.valide) },
        });
      }
      router.push(urlEtape(archiveId, etapeSuivante(verification.etapes, "prix")));
    } catch (e) {
      setOccupe(false);
      setErreur(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    }
  }

  return (
    <CadreEtape
      etape="prix"
      titre="Validez les prix"
      intro={
        avecProposition
          ? "Eterna propose un prix pour un usage documentaire. Acceptez-le ou changez-le. Vous recevez 70 % de chaque licence."
          : "Fixez un prix pour un usage documentaire. Vous recevez 70 % de chaque licence, Eterna garde 30 %."
      }
      mention={avecProposition ? MENTIONS.prix : undefined}
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            {validees} prix validé{validees > 1 ? "s" : ""} sur {publiables.length}
          </span>
          <Bouton onClick={passerALaSignature} disabled={occupe || !pret}>
            {occupe ? "Enregistrement…" : "Passer à la signature"}
          </Bouton>
        </>
      }
    >
      <p className="flex items-start gap-3 rounded-xl bg-surface p-4 text-petit text-encre">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
        <span>
          {avecProposition
            ? "L'IA s'appuie sur la durée, l'époque et le nombre de séquences proches déjà publiées (même lieu, même décennie)."
            : "Aucune proposition de prix pour l'instant : c'est vous qui fixez le prix."}{" "}
          Réseaux sociaux : 45 % du prix documentaire. Éducation : gratuit si vous l&apos;avez autorisée au dépôt.
        </span>
      </p>

      {sequences.length === 0 ? (
        <EtatEcran etat="vide" message="Aucune séquence à mettre en vente pour l'instant." className="mt-6" />
      ) : (
        <table className="mt-6 w-full text-start">
          <thead>
            <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
              <th scope="col" className="py-2 pe-4 font-normal">Séquence</th>
              {avecProposition && (
                <th scope="col" className="py-2 pe-4 font-normal">Proposé par l&apos;IA</th>
              )}
              <th scope="col" className="py-2 pe-4 font-normal">Votre prix</th>
              <th scope="col" className="py-2 pe-4 font-normal">Votre part</th>
              <th scope="col" className="py-2 font-normal">Validé</th>
            </tr>
          </thead>
          <tbody>
            {sequences.map((s) => {
              const l = lignes[s.id] ?? { prix: "", valide: false };
              const prix = millimes(l.prix);
              const bloque = estBloquee(s);
              const nom = `${s.numero}. ${s.titre ?? "Séquence sans titre"}`;
              return (
                <tr key={s.id} className={cx("border-b border-bordure", bloque && "text-secondaire")}>
                  <td className="py-3 pe-4 text-corps">{nom}</td>
                  {bloque ? (
                    <td colSpan={colonnes} className="py-3 text-petit">
                      <span className="inline-flex items-center gap-2">
                        <Lock aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        Bloquée, accord manquant : elle ne sera pas mise en vente.
                      </span>
                    </td>
                  ) : (
                    <>
                      {avecProposition && (
                        <td className="py-3 pe-4">
                          {s.prix_propose ? (
                            <>
                              <span className="block text-corps text-encre">
                                {formaterPrix(s.prix_propose.prix_documentaire_millimes)}
                              </span>
                              <span className="block font-narrow text-meta text-secondaire">
                                entre {s.prix_propose.fourchette_basse_millimes / 1000} et{" "}
                                {formaterPrix(s.prix_propose.fourchette_haute_millimes)}
                              </span>
                              <span className="block font-narrow text-meta text-secondaire">{s.prix_propose.raison}</span>
                            </>
                          ) : (
                            <span className="text-petit text-secondaire">Aucune proposition</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 pe-4">
                        <input
                          aria-label={`Votre prix, séquence ${s.numero}`}
                          inputMode="decimal"
                          placeholder="90"
                          value={l.prix}
                          onChange={(e) =>
                            setLignes((x) => ({ ...x, [s.id]: { prix: e.target.value, valide: false } }))
                          }
                          aria-invalid={l.prix !== "" && prix === null}
                          className="h-10 w-28 rounded-lg border border-bordure-forte px-3 text-corps aria-invalid:border-erreur"
                        />
                        <span className="ms-2 text-petit text-secondaire">DT</span>
                      </td>
                      <td className="py-3 pe-4 text-corps">{prix ? formaterPrix(partArchiveur(prix)) : "Prix à fixer"}</td>
                      <td className="py-3">
                        <input
                          type="checkbox"
                          aria-label={`Prix validé, séquence ${s.numero}`}
                          checked={l.valide}
                          disabled={!prix}
                          onChange={(e) => setLignes((x) => ({ ...x, [s.id]: { ...l, valide: e.target.checked } }))}
                          className="size-5 accent-encre"
                        />
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {bloquees > 0 && (
        <p className="mt-3 text-petit text-secondaire">
          {bloquees} séquence{bloquees > 1 ? "s" : ""} bloquée{bloquees > 1 ? "s" : ""} : pas de prix à fixer.
        </p>
      )}
      {erreur && (
        <p role="alert" className="mt-4 text-petit text-erreur">
          {erreur}
        </p>
      )}
    </CadreEtape>
  );
}
