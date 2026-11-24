"use client";

import { Info, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
import { useFormats } from "@/lib/formats";
import { useMentions } from "@/lib/transparence";
import { estBloquee, etapeSuivante, urlEtape, type PrixPropose } from "@/lib/verification";

type Ligne = { prix: string; valide: boolean };

/**
 * « 90 », « 90,5 », « 90 DT », « 90 TND » ou « ٩٠ د.ت » → 90000 millimes ; null si illisible.
 * Chiffres arabes (٠ à ٩) et virgule arabe (« ٫ ») acceptés comme leurs équivalents latins.
 */
export function millimes(texte: string): number | null {
  const t = texte
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/\s|DT|TND|د\.ت/gi, "")
    .replace(/[,٫]/, ".");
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
  const t = useTranslations("verifier_prix");
  const f = useFormats();
  const mentions = useMentions();
  const raison = useRaison();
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
            prix: s.prix_documentaire_millimes
              ? f.nombre(s.prix_documentaire_millimes / 1000, { maximumFractionDigits: 3, useGrouping: false })
              : "",
            valide: s.validations.includes("prix"),
          },
        ]),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `f` suit la langue, fixe sur la page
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
      setErreur(e instanceof Error ? e.message : t("echec"));
    }
  }

  return (
    <CadreEtape
      etape="prix"
      titre={t("titre")}
      intro={avecProposition ? t("intro_proposition") : t("intro")}
      mention={avecProposition ? mentions.prix : undefined}
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            {t("validees", { validees, total: publiables.length })}
          </span>
          <Bouton onClick={passerALaSignature} disabled={occupe || !pret}>
            {occupe ? t("enregistrement") : t("passer_signature")}
          </Bouton>
        </>
      }
    >
      <p className="flex items-start gap-3 rounded-xl bg-surface p-4 text-petit text-encre">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
        <span>
          {avecProposition ? t("aide_proposition") : t("aide_sans_proposition")} {t("aide_usages")}
        </span>
      </p>

      {sequences.length === 0 ? (
        <EtatEcran etat="vide" message={t("vide")} className="mt-6" />
      ) : (
        <table className="mt-6 w-full text-start">
          <thead>
            <tr className="border-b border-bordure font-narrow text-meta text-secondaire">
              <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.sequence")}</th>
              {avecProposition && (
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.propose")}</th>
              )}
              <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.votre_prix")}</th>
              <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.votre_part")}</th>
              <th scope="col" className="py-2 font-normal">{t("colonnes.valide")}</th>
            </tr>
          </thead>
          <tbody>
            {sequences.map((s) => {
              const l = lignes[s.id] ?? { prix: "", valide: false };
              const prix = millimes(l.prix);
              const bloque = estBloquee(s);
              const nom = t("nom", { numero: s.numero, titre: s.titre ?? t("sans_titre") });
              return (
                <tr key={s.id} className={cx("border-b border-bordure", bloque && "text-secondaire")}>
                  <td className="py-3 pe-4 text-corps">{nom}</td>
                  {bloque ? (
                    <td colSpan={colonnes} className="py-3 text-petit">
                      <span className="inline-flex items-center gap-2">
                        <Lock aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {t("bloquee")}
                      </span>
                    </td>
                  ) : (
                    <>
                      {avecProposition && (
                        <td className="py-3 pe-4">
                          {s.prix_propose ? (
                            <>
                              <span className="block text-corps text-encre">
                                {f.prix(s.prix_propose.prix_documentaire_millimes)}
                              </span>
                              <span className="block font-narrow text-meta text-secondaire">
                                {t("fourchette", {
                                  basse: f.prix(s.prix_propose.fourchette_basse_millimes),
                                  haute: f.prix(s.prix_propose.fourchette_haute_millimes),
                                })}
                              </span>
                              <span
                                lang={s.prix_propose.elements ? undefined : "fr"}
                                className="block font-narrow text-meta text-secondaire"
                              >
                                {raison(s.prix_propose)}
                              </span>
                            </>
                          ) : (
                            <span className="text-petit text-secondaire">{t("aucune_proposition")}</span>
                          )}
                        </td>
                      )}
                      <td className="py-3 pe-4">
                        <input
                          aria-label={t("prix_aria", { numero: s.numero })}
                          inputMode="decimal"
                          dir="ltr"
                          placeholder="90"
                          value={l.prix}
                          onChange={(e) =>
                            setLignes((x) => ({ ...x, [s.id]: { prix: e.target.value, valide: false } }))
                          }
                          aria-invalid={l.prix !== "" && prix === null}
                          className="h-10 w-28 rounded-lg border border-bordure-forte px-3 text-corps aria-invalid:border-erreur"
                        />
                        <span className="ms-2 text-petit text-secondaire">{t("devise")}</span>
                      </td>
                      <td className="py-3 pe-4 text-corps">{prix ? f.prix(partArchiveur(prix)) : t("prix_a_fixer")}</td>
                      <td className="py-3">
                        <input
                          type="checkbox"
                          aria-label={t("valide_aria", { numero: s.numero })}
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
          {t("bloquees", { n: bloquees })}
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

/**
 * Raison d'un prix proposé, écrite dans la langue du site à partir de ses éléments
 * (durée, époque, séquences proches). Une proposition plus ancienne n'a que sa phrase en français.
 */
function useRaison() {
  const t = useTranslations("verifier_prix.raison");
  const f = useFormats();
  return (p: PrixPropose): string => {
    const e = p.elements;
    if (!e) return p.raison;
    const decennie = e.decennie === null ? "" : String(e.decennie);
    return f.liste([
      t(`taille.${e.taille}`, { duree: f.duree(e.duree_s) }),
      t(`epoque.${e.epoque}`, { decennie }),
      t(`concurrence.${e.concurrence}`, { n: e.proches }),
    ]);
  };
}
