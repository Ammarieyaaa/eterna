"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LecteurRelecture } from "./LecteurRelecture";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { EtatEcran } from "@/components/EtatEcran";
import {
  ArchiveNonModifiable,
  CadreEtape,
  EtatVerificationEcran,
  useVerification,
} from "@/components/EtapeVerification";
import { api } from "@/lib/api";
import { cx } from "@/lib/classes";
import { nomLangue } from "@/lib/recherche";
import { etapeSuivante, minutesSecondes, urlEtape } from "@/lib/verification";
import { MentionIA } from "@/components/MentionIA";
import { MENTIONS } from "@/lib/transparence";

export type LigneSousTitre = {
  id: string;
  langue: string;
  debut_s: number;
  fin_s: number;
  texte: string;
  a_verifier: boolean;
  relu: boolean;
  original: string | null;
  langue_originale: string | null;
  mots_incertains: string[];
};

type Chargement =
  | { etat: "chargement" }
  | { etat: "pret"; parSequence: Record<string, LigneSousTitre[]> }
  | { etat: "erreur"; message: string };

/** Langues de l'arabe et de la derja : lues de droite à gauche. */
const DROITE_A_GAUCHE = new Set(["ar", "derja", "aeb", "apc", "arabe"]);

/** Langues présentes, le français en premier (les autres sont relues après). */
export function languesDe(lignes: LigneSousTitre[]): string[] {
  return [...new Set(lignes.map((l) => l.langue))].sort((a, b) => (a === "fr" ? -1 : b === "fr" ? 1 : a.localeCompare(b)));
}

/** C7 · Séquence par séquence et langue par langue : l'archiveur relit et corrige chaque ligne. */
export function PageSousTitresClient({ archiveId }: { archiveId: string }) {
  const router = useRouter();
  const { etat, recharger } = useVerification(archiveId);
  const [chargement, setChargement] = useState<Chargement>({ etat: "chargement" });
  const [position, setPosition] = useState(0);
  const [textes, setTextes] = useState<Record<string, string>>({});
  const [relu, setRelu] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Lignes de chaque séquence (route de l'archiveur, propriétaire seulement).
  useEffect(() => {
    if (etat.etat !== "pret") return;
    let annule = false;
    Promise.all(
      etat.donnees.sequences.map(async (s) => [s.id, await api.lire<LigneSousTitre[]>(`/sequences/${s.id}/sous-titres`)] as const),
    )
      .then((paires) => {
        if (annule) return;
        const parSequence = Object.fromEntries(paires);
        setChargement({ etat: "pret", parSequence });
        setTextes(Object.fromEntries(paires.flatMap(([, lignes]) => lignes.map((l) => [l.id, l.texte]))));
      })
      .catch((e: unknown) => {
        if (!annule) setChargement({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [etat]);

  if (etat.etat !== "pret") return <EtatVerificationEcran etat={etat} recharger={recharger} />;
  const { verification, sequences } = etat.donnees;
  if (verification.statut_archive !== "a_verifier") return <ArchiveNonModifiable statut={verification.statut_archive} />;
  if (chargement.etat === "chargement") return <EtatVerificationEcran etat={{ etat: "chargement" }} recharger={recharger} />;
  if (chargement.etat === "erreur") return <EtatVerificationEcran etat={chargement} recharger={recharger} />;

  // Une page par couple (séquence, langue), dans l'ordre des séquences, le français d'abord.
  const pages = sequences.flatMap((s) =>
    languesDe(chargement.parSequence[s.id] ?? []).map((langue) => ({ sequence: s, langue })),
  );
  const suite = urlEtape(archiveId, etapeSuivante(verification.etapes, "sous_titres"));

  if (pages.length === 0) {
    return (
      <CadreEtape
        etape="sous_titres"
        titre="Corrigez les sous-titres"
        intro="Aucun sous-titre n'a été produit pour cette archive."
        donnees={etat.donnees}
        pied={<Bouton onClick={() => router.push(suite)}>Continuer</Bouton>}
      >
        <EtatEcran
          etat="vide"
          message="Il n'y a rien à relire ici : aucun sous-titre n'a été préparé pour l'instant. Vous pouvez passer à l'étape suivante."
        />
      </CadreEtape>
    );
  }

  const page = pages[Math.min(position, pages.length - 1)]!;
  const lignes = (chargement.parSequence[page.sequence.id] ?? []).filter((l) => l.langue === page.langue);
  const autres = languesDe(chargement.parSequence[page.sequence.id] ?? []).filter((l) => l !== page.langue);
  const derniere = position >= pages.length - 1;

  async function validerEtContinuer() {
    setOccupe(true);
    setErreur(null);
    try {
      await api.modifier(`/sequences/${page.sequence.id}/sous-titres`, {
        lignes: lignes.map((l) => ({ id: l.id, texte: (textes[l.id] ?? l.texte).trim() || l.texte })),
      });
      // Toutes les langues de la séquence relues : l'étape « sous-titres » est validée pour elle.
      const resteALire = pages.slice(position + 1).some((p) => p.sequence.id === page.sequence.id);
      if (!resteALire) await api.modifier(`/sequences/${page.sequence.id}`, { valide: { sous_titres: true } });
      if (derniere) {
        router.push(suite);
        return;
      }
      setPosition((p) => p + 1);
      setRelu(false);
      setOccupe(false);
    } catch (e) {
      setOccupe(false);
      setErreur(e instanceof Error ? e.message : "L'enregistrement a échoué.");
    }
  }

  return (
    <CadreEtape
      etape="sous_titres"
      titre="Corrigez les sous-titres"
      intro={`Séquence ${page.sequence.numero} sur ${sequences.length}. Les lignes et les mots dont l'IA n'est pas sûre sont signalés en orange.`}
      donnees={etat.donnees}
      pied={
        <>
          <span className="text-petit text-secondaire">
            Séquence {page.sequence.numero} sur {sequences.length}
          </span>
          <Bouton onClick={validerEtContinuer} disabled={!relu || occupe}>
            {occupe ? "Enregistrement…" : "Valider et continuer"}
          </Bouton>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,420px)_1fr]">
        <div className="flex flex-col gap-3">
          <LecteurRelecture
            apercu={page.sequence.apercu}
            vignette={page.sequence.vignette}
            numero={page.sequence.numero}
            debutSequence={page.sequence.debut_s ?? 0}
            lignes={lignes}
            textes={textes}
          />
          <p className="text-petit text-secondaire">Langue des sous-titres</p>
          <p className="rounded-lg bg-surface px-4 py-3 text-corps text-encre">{nomLangue(page.langue) ?? page.langue}</p>
          {autres.length > 0 && (
            <p className="text-petit text-secondaire">
              Les sous-titres en {autres.map((l) => nomLangue(l) ?? l).join(", ")} seront relus après.
            </p>
          )}
          <MentionIA>{MENTIONS.sousTitres} Rien n&apos;est publié avant votre relecture.</MentionIA>
        </div>

        <div className="flex flex-col gap-3">
          {lignes.map((l) => (
            <LigneEditable key={l.id} ligne={l} debutSequence={page.sequence.debut_s ?? 0} texte={textes[l.id] ?? l.texte} changer={(t) => setTextes((x) => ({ ...x, [l.id]: t }))} />
          ))}
          <CaseACocher
            libelle="J'ai relu les sous-titres de cette séquence"
            checked={relu}
            onChange={(e) => setRelu(e.target.checked)}
          />
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
        </div>
      </div>
    </CadreEtape>
  );
}

function LigneEditable({
  ligne: l,
  debutSequence,
  texte,
  changer,
}: {
  ligne: LigneSousTitre;
  debutSequence: number;
  texte: string;
  changer: (t: string) => void;
}) {
  const incertaine = l.a_verifier || l.mots_incertains.length > 0;
  const rtl = DROITE_A_GAUCHE.has((l.langue_originale ?? "").toLowerCase());
  const id = `ligne-${l.id}`;
  return (
    <div className={cx("rounded-xl border p-4", incertaine ? "border-alerte" : "border-bordure")}>
      <p className="font-narrow text-timecode text-secondaire">{minutesSecondes(l.debut_s - debutSequence)}</p>
      {l.original && (
        <p dir={rtl ? "rtl" : "auto"} lang={l.langue_originale ?? undefined} className="mt-1 text-corps-large text-encre">
          {l.original}
        </p>
      )}
      <label htmlFor={id} className="sr-only">
        Sous-titre à {minutesSecondes(l.debut_s - debutSequence)}
      </label>
      <input
        id={id}
        value={texte}
        maxLength={1000}
        onChange={(e) => changer(e.target.value)}
        className="mt-2 w-full rounded-md border border-transparent bg-transparent px-1 py-1 text-corps text-encre hover:border-bordure focus:border-encre focus:outline-none"
      />
      {incertaine && (
        <p className="mt-2 text-petit text-alerte">
          {l.mots_incertains.length > 0
            ? `Mot incertain : « ${l.mots_incertains.join(" », « ")} ». Écoutez et corrigez si besoin.`
            : "Ligne incertaine. Écoutez et corrigez si besoin."}
        </p>
      )}
    </div>
  );
}
