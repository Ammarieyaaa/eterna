"use client";

import { CircleAlert, CircleCheck, CircleX, FileSearch, type LucideIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { formaterTimecode } from "@/lib/recherche";
import type { FicheCulturelle } from "../sequences/[id]/ContexteCulturel";

/**
 * P-15 · Vérifier un PDF de fiche culturelle, depuis le pied de page. Deux moyens : le
 * fichier (empreinte calculée dans le navigateur, le fichier n'est pas envoyé), ou, pour
 * un exemplaire imprimé, le code (on compare le contenu émis). Le verdict remplace le
 * formulaire, pour qu'on ne puisse pas le manquer.
 */

type Document = {
  code: string;
  emis_le: string;
  valable: boolean;
  sequence?: string;
  affirmations?: FicheCulturelle["affirmations"];
  sources?: FicheCulturelle["sources"];
};

type Moyen = "code" | "fichier";
type Controle = { par: Moyen; nom: string };

type Etat =
  | { etat: "attente" }
  | { etat: "chargement" }
  | { etat: "erreur"; message: string; relancer: () => void }
  | ({ etat: "inconnu" } & Controle)
  | ({ etat: "trouve"; document: Document } & Controle);

async function empreinteSha256(fichier: File): Promise<string> {
  const condense = await crypto.subtle.digest("SHA-256", await fichier.arrayBuffer());
  return Array.from(new Uint8Array(condense), (octet) => octet.toString(16).padStart(2, "0")).join("");
}

export function PageVerifierClient() {
  const codeInitial = useSearchParams().get("code") ?? "";
  const [code, setCode] = useState(codeInitial);
  const [etat, setEtat] = useState<Etat>({ etat: "attente" });
  const derniere = useRef(0);

  const verifier = useCallback(async (valeur: string | File) => {
    const numero = ++derniere.current;
    const afficher = (suivant: Etat) => numero === derniere.current && setEtat(suivant);
    const controle: Controle =
      typeof valeur === "string" ? { par: "code", nom: valeur.trim() } : { par: "fichier", nom: valeur.name };
    afficher({ etat: "chargement" });
    try {
      const chemin =
        typeof valeur === "string"
          ? `/verification/documents/${encodeURIComponent(valeur.trim())}`
          : `/verification/fichiers/${await empreinteSha256(valeur)}`;
      afficher({ etat: "trouve", ...controle, document: await api.lire<Document>(chemin) });
    } catch (e) {
      if (e instanceof ErreurApi && e.code === "introuvable") afficher({ etat: "inconnu", ...controle });
      else
        afficher({
          etat: "erreur",
          message: e instanceof ErreurApi ? e.message : "La vérification n'a pas pu se faire.",
          relancer: () => void verifier(valeur),
        });
    }
  }, []);

  useEffect(() => {
    if (codeInitial) void verifier(codeInitial);
  }, [codeInitial, verifier]);

  function recommencer() {
    derniere.current++;
    setCode("");
    setEtat({ etat: "attente" });
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-6 py-12 sm:py-16">
      <h1 className="text-h1 font-semibold text-encre">Vérifier un document</h1>
      <p className="mt-3 text-corps text-secondaire">
        Une fiche culturelle vous a été transmise ? Contrôlez en quelques secondes qu&apos;elle vient bien
        d&apos;Eterna et qu&apos;elle n&apos;a pas été modifiée. Aucun compte n&apos;est nécessaire.
      </p>

      <div className="mt-8">
        {etat.etat === "attente" && (
          <div className="flex flex-col gap-6">
            <ZoneFichier choisir={(fichier) => void verifier(fichier)} />
            <p className="flex items-center gap-4 text-petit text-secondaire before:h-px before:flex-1 before:bg-bordure after:h-px after:flex-1 after:bg-bordure">
              ou, avec un exemplaire imprimé
            </p>
            <form
              className="flex flex-col gap-4 rounded-xl border border-bordure bg-surface p-6"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim()) void verifier(code);
              }}
            >
              <Champ
                id="verifier-code"
                libelle="Code de vérification"
                aide="Il est écrit en bas de chaque page du document."
                placeholder="ETR-FC-XXXXX-XXXXX-XXXXX"
                autoComplete="off"
                spellCheck={false}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full"
              />
              <Bouton type="submit" variante="secondaire" disabled={!code.trim()} className="self-start">
                Vérifier le code
              </Bouton>
            </form>
          </div>
        )}
        {etat.etat === "chargement" && <EtatEcran etat="chargement" message="Vérification…" />}
        {etat.etat === "erreur" && <EtatEcran etat="erreur" message={etat.message} reessayer={etat.relancer} />}
        {etat.etat === "inconnu" && (
          <Verdict
            icone={CircleX}
            couleur="text-erreur"
            titre="Document non authentique"
            detail={
              etat.par === "fichier"
                ? "Ce fichier a été modifié, ou n'a pas été émis par Eterna. Ne vous y fiez pas."
                : "Eterna n'a émis aucun document avec ce code. Vérifiez la saisie, sinon ne vous y fiez pas."
            }
            controle={etat}
          />
        )}
        {etat.etat === "trouve" && <Resultat document={etat.document} controle={etat} />}
        {(etat.etat === "erreur" || etat.etat === "inconnu" || etat.etat === "trouve") && (
          <Bouton variante="secondaire" className="mt-6" onClick={recommencer}>
            Vérifier un autre document
          </Bouton>
        )}
      </div>
    </div>
  );
}

function ZoneFichier({ choisir }: { choisir: (fichier: File) => void }) {
  const champ = useRef<HTMLInputElement>(null);
  const [survol, setSurvol] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  function recevoir(fichier?: File) {
    if (!fichier) return;
    if (fichier.type !== "application/pdf" && !fichier.name.toLowerCase().endsWith(".pdf")) {
      setRefus(`« ${fichier.name} » n'est pas un PDF. Choisissez le fichier PDF de la fiche.`);
      return;
    }
    setRefus(null);
    choisir(fichier);
  }

  return (
    <div
      data-testid="zone-fichier"
      onDragOver={(e) => {
        e.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSurvol(false);
        recevoir(e.dataTransfer.files[0]);
      }}
      className={cx(
        "flex flex-col items-center gap-4 rounded-xl border-2 border-dashed px-6 py-12 text-center",
        survol ? "border-accent bg-sureleve" : "border-bordure-forte bg-surface",
      )}
    >
      <span className="grid size-14 place-items-center rounded-full bg-sureleve">
        <FileSearch aria-hidden="true" className="size-7 text-encre" strokeWidth={1.75} />
      </span>
      <p className="text-h3 font-semibold text-encre">Glissez le PDF ici</p>
      <input
        ref={champ}
        type="file"
        accept=".pdf,application/pdf"
        aria-label="Fichier PDF à contrôler"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          recevoir(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <Bouton onClick={() => champ.current?.click()}>Choisir un fichier PDF</Bouton>
      <p className="text-petit text-secondaire">
        Le contrôle le plus sûr. Le fichier reste sur votre appareil : il n&apos;est pas envoyé.
      </p>
      {refus && (
        <p role="alert" className="text-petit text-erreur">
          {refus}
        </p>
      )}
    </div>
  );
}

function Verdict({
  icone: Icone,
  couleur,
  titre,
  detail,
  controle,
  children,
}: {
  icone: LucideIcon;
  couleur: string;
  titre: string;
  detail: string;
  controle: Controle;
  children?: React.ReactNode;
}) {
  const titreRef = useRef<HTMLHeadingElement>(null);
  // Le formulaire disparaît : le focus va au verdict, qui est alors lu à voix haute.
  useEffect(() => titreRef.current?.focus(), []);
  return (
    <section aria-label="Résultat de la vérification" className="rounded-xl border border-bordure bg-surface p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <Icone aria-hidden="true" className={cx("size-10 shrink-0", couleur)} strokeWidth={1.75} />
        <div className="min-w-0">
          <h2 ref={titreRef} tabIndex={-1} className={cx("text-h2 font-semibold focus:outline-none", couleur)}>
            {titre}
          </h2>
          <p className="mt-2 text-corps text-encre">{detail}</p>
          <p className="mt-2 font-narrow text-meta break-all text-secondaire">
            {controle.par === "fichier" ? "Fichier contrôlé" : "Code contrôlé"} : {controle.nom}
          </p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Resultat({ document, controle }: { document: Document; controle: Controle }) {
  const date = new Date(document.emis_le).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  if (!document.valable) {
    return (
      <Verdict
        icone={CircleAlert}
        couleur="text-encre"
        titre="Document plus valable"
        detail={`Eterna l'a émis le ${date}, mais la fiche a été retirée ou la séquence n'est plus disponible.`}
        controle={controle}
      />
    );
  }
  const parFichier = controle.par === "fichier";
  return (
    <Verdict
      icone={parFichier ? CircleCheck : CircleAlert}
      couleur={parFichier ? "text-succes" : "text-encre"}
      titre={parFichier ? "Fichier authentique et intact" : "Code émis par Eterna"}
      detail={
        parFichier
          ? "C'est exactement le fichier émis par Eterna."
          : "Le code seul ne suffit pas : comparez le contenu ci-dessous, mot à mot, à votre document."
      }
      controle={controle}
    >
      <div className="mt-6 border-t border-bordure pt-5">
        <h3 className="text-corps font-semibold text-encre">« {document.sequence} »</h3>
        <p className="mt-1 font-narrow text-meta text-secondaire">
          {document.code}, émis le {date}
        </p>
        <ol className="mt-4 flex flex-col gap-4">
          {document.affirmations?.map((a) => (
            <li key={a.source}>
              <p className="text-corps text-encre">{a.texte}</p>
              <p className="mt-1 text-petit text-secondaire">
                {a.debut_s === undefined ? "Cité" : `Cité à ${formaterTimecode(a.debut_s)}`} : « <bdi>{a.citation}</bdi> ».
                Wikipédia, « {document.sources?.find((s) => s.id === a.source)?.titre} ».
              </p>
            </li>
          ))}
        </ol>
      </div>
    </Verdict>
  );
}
