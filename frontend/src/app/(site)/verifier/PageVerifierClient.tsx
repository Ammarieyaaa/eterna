"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";
import { formaterTimecode } from "@/lib/recherche";
import type { FicheCulturelle } from "../sequences/[id]/ContexteCulturel";

/**
 * P-15 · Vérifier un PDF de fiche culturelle : par son code (on compare le contenu émis)
 * ou par le fichier (empreinte calculée dans le navigateur, le fichier n'est pas envoyé).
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

type Etat =
  | { etat: "attente" }
  | { etat: "chargement" }
  | { etat: "inconnu"; par: Moyen }
  | { etat: "erreur"; message: string; relancer: () => void }
  | { etat: "trouve"; par: Moyen; document: Document };

async function empreinteSha256(fichier: File): Promise<string> {
  const condense = await crypto.subtle.digest("SHA-256", await fichier.arrayBuffer());
  return Array.from(new Uint8Array(condense), (octet) => octet.toString(16).padStart(2, "0")).join("");
}

export function PageVerifierClient() {
  const codeInitial = useSearchParams().get("code") ?? "";
  const [code, setCode] = useState(codeInitial);
  const [etat, setEtat] = useState<Etat>({ etat: "attente" });
  const derniere = useRef(0);

  const verifier = useCallback(async (par: Moyen, valeur: string | File) => {
    const numero = ++derniere.current;
    const afficher = (suivant: Etat) => numero === derniere.current && setEtat(suivant);
    afficher({ etat: "chargement" });
    try {
      const chemin =
        typeof valeur === "string"
          ? `/verification/documents/${encodeURIComponent(valeur.trim())}`
          : `/verification/fichiers/${await empreinteSha256(valeur)}`;
      afficher({ etat: "trouve", par, document: await api.lire<Document>(chemin) });
    } catch (e) {
      if (e instanceof ErreurApi && e.code === "introuvable") afficher({ etat: "inconnu", par });
      else
        afficher({
          etat: "erreur",
          message: e instanceof ErreurApi ? e.message : "La vérification n'a pas pu se faire.",
          relancer: () => void verifier(par, valeur),
        });
    }
  }, []);

  useEffect(() => {
    if (codeInitial) void verifier("code", codeInitial);
  }, [codeInitial, verifier]);

  return (
    <div className="mx-auto w-full max-w-[720px] px-6 py-12 sm:py-16">
      <h1 className="text-h1 font-semibold text-encre">Vérifier un document</h1>
      <p className="mt-3 text-corps text-secondaire">
        Chaque fiche culturelle en PDF porte un code. Eterna inscrit ce code et l&apos;empreinte du fichier à son
        journal, qui ne peut pas être modifié.
      </p>

      <form
        className="mt-8 flex flex-col items-start gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) void verifier("code", code);
        }}
      >
        <Champ
          id="verifier-code"
          libelle="Code de vérification"
          aide="En bas de chaque page, par exemple ETR-FC-1A2B3-C4D5E-6F708."
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full"
        />
        <Bouton type="submit" disabled={!code.trim()}>
          Vérifier le code
        </Bouton>
      </form>

      <label className="mt-8 flex flex-col gap-1.5 text-petit font-medium text-encre">
        Ou contrôler le fichier PDF
        <input
          type="file"
          accept=".pdf,application/pdf"
          className="text-petit font-normal"
          onChange={(e) => {
            const fichier = e.target.files?.[0];
            if (fichier) void verifier("fichier", fichier);
            e.target.value = "";
          }}
        />
        <span className="font-normal text-secondaire">Le fichier reste sur votre appareil : il n&apos;est pas envoyé.</span>
      </label>

      <div aria-live="polite" className="mt-8">
        {etat.etat === "chargement" && <EtatEcran etat="chargement" message="Vérification…" />}
        {etat.etat === "erreur" && <EtatEcran etat="erreur" message={etat.message} reessayer={etat.relancer} />}
        {etat.etat === "inconnu" && (
          <p role="alert" className="rounded-xl bg-surface p-5 text-corps font-medium text-erreur">
            {etat.par === "fichier"
              ? "Non authentique : ce fichier a été modifié, ou n'a pas été émis par Eterna."
              : "Non authentique : Eterna n'a émis aucun document avec ce code."}
          </p>
        )}
        {etat.etat === "trouve" && <Resultat document={etat.document} par={etat.par} />}
      </div>
    </div>
  );
}

function Resultat({ document, par }: { document: Document; par: Moyen }) {
  const date = new Date(document.emis_le).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  if (!document.valable) {
    return (
      <p role="alert" className="rounded-xl bg-surface p-5 text-corps text-encre">
        Eterna a émis ce document le {date}, mais <strong>il n&apos;est plus valable</strong> : la fiche a été retirée
        ou la séquence n&apos;est plus disponible.
      </p>
    );
  }
  return (
    <section aria-label="Résultat de la vérification" className="rounded-xl bg-surface p-5">
      <h2 className="text-h3 font-semibold text-succes">
        {par === "fichier" ? "Fichier authentique et intact" : "Code émis par Eterna"}
      </h2>
      {par === "code" && (
        <p className="mt-1 text-corps text-encre">
          Le code seul ne suffit pas : comparez le contenu ci-dessous à votre document, ou contrôlez le fichier.
        </p>
      )}
      <p className="mt-3 font-narrow text-meta text-secondaire">
        {document.code}, émis le {date}, pour « {document.sequence} »
      </p>
      <ol className="mt-4 flex flex-col gap-3">
        {document.affirmations?.map((a) => (
          <li key={a.source}>
            <p className="text-corps text-encre">{a.texte}</p>
            <p className="text-petit text-secondaire">
              {a.debut_s === undefined ? "Cité" : `Cité à ${formaterTimecode(a.debut_s)}`} : « {a.citation} ».
              Wikipédia, « {document.sources?.find((s) => s.id === a.source)?.titre} ».
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
