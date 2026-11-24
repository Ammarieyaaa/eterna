"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import { ROUTES_ETAPES, urlEtape, useNomEtape, type EtapeVerification } from "@/lib/verification";

type Archive = { id: string; titre: string; annee: number | null; lieu: string | null; statut: string };
type Verification = { etapes: EtapeVerification[]; signature_possible: boolean };
type Ligne = { archive: Archive; etapes: EtapeVerification[]; sequences: number };

/** Étapes du fil (avec écran), dans l'ordre. */
export function etapesDuFil(etapes: EtapeVerification[]): EtapeVerification[] {
  return etapes.filter((e) => e.requise && ROUTES_ETAPES[e.etape]);
}

/** Où reprendre : la première étape non validée, sinon la signature. */
export function reprise(archiveId: string, etapes: EtapeVerification[]): string {
  const suivante = etapesDuFil(etapes).find((e) => !e.validee);
  return urlEtape(archiveId, suivante?.etape ?? "signature");
}

/** « À vérifier » : chaque archive prête, son avancement et le bouton pour reprendre. */
export function PageAVerifierClient() {
  const t = useTranslations("a_verifier");
  const f = useFormats();
  const nomEtape = useNomEtape();
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(() => {
    setLignes(null);
    setErreur(false);
    (async () => {
      const archives = (await api.lire<Archive[]>("/archives")).filter((a) => a.statut === "a_verifier");
      return Promise.all(
        archives.map(async (archive) => {
          const [verification, sequences] = await Promise.all([
            api.lire<Verification>(`/archives/${archive.id}/verification`),
            api.lire<unknown[]>(`/archives/${archive.id}/sequences`),
          ]);
          return { archive, etapes: verification.etapes, sequences: sequences.length };
        }),
      );
    })()
      .then(setLignes)
      .catch(() => setErreur(true));
  }, []);
  useEffect(charger, [charger]);

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div>
        <h1 className="text-h1 font-semibold">{t("titre")}</h1>
        <p className="mt-2 text-corps text-secondaire">{t("intro")}</p>
      </div>
      {erreur && <EtatEcran etat="erreur" message={t("erreur")} reessayer={charger} />}
      {!erreur && lignes === null && (
        <div role="status" aria-label={t("chargement")} className="flex flex-col gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      )}
      {lignes?.length === 0 && (
        <EtatEcran
          etat="vide"
          message={t("vide")}
          action={
            <LienBouton href="/archiveur/deposer" taille="petit">
              {t("deposer")}
            </LienBouton>
          }
        />
      )}
      {lignes && lignes.length > 0 && (
        <ul className="flex flex-col gap-4">
          {lignes.map(({ archive: a, etapes, sequences }) => {
            const fil = etapesDuFil(etapes);
            const validees = fil.filter((e) => e.validee).length;
            return (
              <li key={a.id} className="rounded-xl border border-bordure bg-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-h3 font-semibold text-encre">{a.titre}</h2>
                    <p className="mt-1 font-narrow text-meta text-secondaire">
                      {f.liste([a.lieu, a.annee, t("sequences", { n: sequences })])}
                    </p>
                  </div>
                  <Badge etat="non-relu">
                    {t("avancement", { validees, total: fil.length })}
                  </Badge>
                </div>
                <ol aria-label={t("verification_de", { titre: a.titre })} className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
                  {fil.map((e) => (
                    <li
                      key={e.etape}
                      className={cx("flex items-center gap-1.5 text-petit", e.validee ? "text-encre" : "text-secondaire")}
                    >
                      {e.validee ? (
                        <Check aria-hidden="true" className="size-4 text-succes" strokeWidth={2} />
                      ) : (
                        <span aria-hidden="true" className="size-3.5 rounded-full border border-bordure-forte" />
                      )}
                      {nomEtape.verification(e)}
                      <span className="sr-only">{e.validee ? t("validee_sr") : t("a_faire_sr")}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-5">
                  <LienBouton href={reprise(a.id, etapes)}>
                    {validees === 0 ? t("commencer") : validees === fil.length ? t("signer") : t("continuer")}
                    <span className="sr-only">{t("pour_sr", { titre: a.titre })}</span>
                  </LienBouton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
