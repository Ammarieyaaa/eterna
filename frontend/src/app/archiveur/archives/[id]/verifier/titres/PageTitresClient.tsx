"use client";

import { ApercuSequence } from "@/components/ApercuSequence";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import {
  ArchiveNonModifiable,
  CadreEtape,
  EtatVerificationEcran,
  useVerification,
} from "@/components/EtapeVerification";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { etapeSuivante, minutesSecondes, urlEtape, type SequenceAVerifier } from "@/lib/verification";
import { useMentions } from "@/lib/transparence";

type Brouillon = { titre: string; description: string; lieu: string; annee: string; mots: string; valide: boolean };

function brouillonDe(s: SequenceAVerifier): Brouillon {
  return {
    titre: s.titre ?? "",
    description: s.description ?? "",
    lieu: s.lieu ?? "",
    annee: s.annee ? String(s.annee) : "",
    mots: (s.mots_cles ?? []).join(", "),
    valide: s.validations.includes("titres"),
  };
}

/** Corps du PATCH : seulement les champs remplis, et l'étape « titres » cochée ou non. */
export function corpsTitres(b: Brouillon) {
  return {
    titre: b.titre.trim() || null,
    description: b.description.trim() || null,
    lieu: b.lieu.trim() || null,
    annee: b.annee.trim() ? Number(b.annee) : null,
    // Virgule latine ou arabe (« ، ») : les deux séparent les mots-clés.
    mots_cles: b.mots
      .split(/[,،]/)
      .map((m) => m.trim())
      .filter(Boolean),
    valide: { titres: b.valide },
  };
}

/** C6 · Titre, description, lieu, année et mots-clés de chaque séquence, puis validation une par une. */
export function PageTitresClient({ archiveId }: { archiveId: string }) {
  const t = useTranslations("verifier_titres");
  const mentions = useMentions();
  const router = useRouter();
  const { etat, recharger } = useVerification(archiveId);
  const [brouillons, setBrouillons] = useState<Record<string, Brouillon>>({});
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (etat.etat !== "pret") return;
    setBrouillons(Object.fromEntries(etat.donnees.sequences.map((s) => [s.id, brouillonDe(s)])));
  }, [etat]);

  if (etat.etat !== "pret") return <EtatVerificationEcran etat={etat} recharger={recharger} />;
  const { verification, sequences } = etat.donnees;
  if (verification.statut_archive !== "a_verifier") return <ArchiveNonModifiable statut={verification.statut_archive} />;

  const validees = sequences.filter((s) => brouillons[s.id]?.valide).length;
  const toutValide = sequences.length > 0 && validees === sequences.length;

  function changer(id: string, modif: Partial<Brouillon>) {
    setBrouillons((b) => ({ ...b, [id]: { ...b[id]!, ...modif } }));
  }

  async function enregistrerEtContinuer() {
    setOccupe(true);
    setErreur(null);
    try {
      for (const s of sequences) {
        await api.modifier(`/sequences/${s.id}`, corpsTitres(brouillons[s.id]!));
      }
      router.push(urlEtape(archiveId, etapeSuivante(verification.etapes, "titres")));
    } catch (e) {
      setOccupe(false);
      setErreur(e instanceof Error ? e.message : t("echec"));
    }
  }

  return (
    <CadreEtape
      etape="titres"
      titre={t("titre")}
      intro={t("intro")}
      mention={mentions.titres}
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            {t("validees", { validees, total: sequences.length })}
          </span>
          <Bouton onClick={enregistrerEtContinuer} disabled={occupe || !toutValide}>
            {occupe ? t("enregistrement") : t("valider_continuer")}
          </Bouton>
        </>
      }
    >
      {sequences.length === 0 ? (
        <EtatEcran etat="vide" message={t("vide")} />
      ) : (
        <div className="flex flex-col gap-5">
          {sequences.map((s) => {
            const b = brouillons[s.id];
            if (!b) return null;
            const vide = !s.titre && !s.description;
            return (
              <section
                key={s.id}
                aria-labelledby={`titre-seq-${s.id}`}
                className={cx(
                  "grid gap-5 rounded-xl border p-5 lg:grid-cols-[180px_1fr_150px]",
                  b.valide ? "border-bordure" : "border-encre",
                )}
              >
                <div>
                  <ApercuSequence apercu={s.apercu} vignette={s.vignette} libelle={t("apercu", { numero: s.numero })} />
                  <h2 id={`titre-seq-${s.id}`} className="mt-3 text-corps font-medium">
                    {t("sequence", { numero: s.numero })}
                  </h2>
                  <p className="font-narrow text-meta text-secondaire">
                    {t("plage", { debut: minutesSecondes(s.debut_s ?? 0), fin: minutesSecondes(s.fin_s ?? 0) })}
                  </p>
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                  <Champ libelle={t("champ_titre")} dir="auto" value={b.titre} maxLength={300} onChange={(e) => changer(s.id, { titre: e.target.value })} />
                  <Champ
                    libelle={t("champ_description")}
                    dir="auto"
                    value={b.description}
                    maxLength={5000}
                    onChange={(e) => changer(s.id, { description: e.target.value })}
                  />
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Champ libelle={t("champ_lieu")} dir="auto" value={b.lieu} onChange={(e) => changer(s.id, { lieu: e.target.value })} />
                    <Champ
                      libelle={t("champ_annee")}
                      dir="ltr"
                      inputMode="numeric"
                      value={b.annee}
                      onChange={(e) => changer(s.id, { annee: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                    />
                    <Champ libelle={t("champ_mots")} aide={t("champ_mots_aide")} dir="auto" value={b.mots} onChange={(e) => changer(s.id, { mots: e.target.value })} />
                  </div>
                  {vide && (
                    <p className="text-petit text-secondaire">
                      {t("rien_propose")}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-start gap-3 lg:items-end">
                  {b.valide ? (
                    <Badge etat="valide">{t("valide")}</Badge>
                  ) : vide ? (
                    <Badge etat="neutre">{t("a_ecrire")}</Badge>
                  ) : (
                    <Badge etat="non-relu">{t("propose_ia")}</Badge>
                  )}
                  <CaseACocher
                    libelle={
                      <span>
                        {t("valide")}
                        <span className="sr-only">{t("valide_sr", { numero: s.numero })}</span>
                      </span>
                    }
                    checked={b.valide}
                    disabled={!b.titre.trim()}
                    onChange={(e) => changer(s.id, { valide: e.target.checked })}
                  />
                </div>
              </section>
            );
          })}
        </div>
      )}
      {erreur && (
        <p role="alert" className="mt-4 text-petit text-erreur">
          {erreur}
        </p>
      )}
    </CadreEtape>
  );
}
