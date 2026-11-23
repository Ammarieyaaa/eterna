"use client";

import { ArrowLeft, Check, Clock, Lock, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ, classesSaisie } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";

export type Demandeur = "personne" | "proche" | "mandataire";

export const DEMANDEURS: Array<{ valeur: Demandeur; libelle: string; aide?: string }> = [
  { valeur: "personne", libelle: "La personne filmée" },
  { valeur: "proche", libelle: "Un proche de la personne filmée", aide: "Par exemple si elle est décédée" },
  { valeur: "mandataire", libelle: "Une personne qui agit pour elle", aide: "Avocat, association, tuteur" },
];

/** Le contact (facultatif) est joint au message : l'équipe sait comment répondre. */
export function messageAvecContact(message: string, contact: string): string {
  const m = message.trim();
  return contact.trim() ? `${m}\n\nPour me répondre : ${contact.trim()}` : m;
}

/**
 * B11 · Une personne filmée (ou qui agit pour elle) demande le retrait d'une séquence.
 * Règle 10 : dès l'envoi, la séquence est bloquée ; l'équipe Eterna décide ensuite.
 */
export function PageRetraitClient({ sequenceId }: { sequenceId: string }) {
  const champFichier = useRef<HTMLInputElement>(null);
  const [titre, setTitre] = useState<string | null>(null);
  const [qui, setQui] = useState<Demandeur>("personne");
  const [moment, setMoment] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [piece, setPiece] = useState<File | null>(null);
  const [certifie, setCertifie] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoyee, setEnvoyee] = useState(false);

  // Titre de la vidéo, s'il est encore visible (après un premier retrait, il ne l'est plus).
  useEffect(() => {
    api
      .lire<{ titre: string }>(`/sequences/${sequenceId}`)
      .then((f) => setTitre(f.titre))
      .catch(() => setTitre(null));
  }, [sequenceId]);

  const pret = certifie && message.trim() !== "" && !envoi;

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    if (!pret) return;
    setEnvoi(true);
    setErreur(null);
    const corps = new FormData();
    corps.append("qui", qui);
    corps.append("message", messageAvecContact(message, contact));
    corps.append("certifie", "true");
    if (moment.trim()) corps.append("moment", moment.trim());
    if (piece) corps.append("piece_identite", piece);
    try {
      await api.creer(`/sequences/${sequenceId}/retrait`, corps);
      setEnvoyee(true);
    } catch (x) {
      setErreur(
        x instanceof ErreurApi && x.code === "introuvable"
          ? "Cette vidéo est introuvable. Vérifiez le lien, ou écrivez-nous."
          : x instanceof Error
            ? x.message
            : "La demande n'a pas pu être envoyée.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  if (envoyee) return <DemandeEnvoyee />;

  return (
    <div className="mx-auto max-w-[640px] px-6 pt-12 pb-24">
      <Link
        href={`/sequences/${sequenceId}`}
        className="inline-flex items-center gap-2 rounded-sm text-petit text-secondaire hover:text-encre"
      >
        <ArrowLeft aria-hidden="true" className="rtl:-scale-x-100 size-4" strokeWidth={1.75} />
        Retour à la vidéo
      </Link>
      <h1 className="mt-4 text-h1 font-semibold">Demander le retrait d&apos;une vidéo</h1>
      <p className="mt-4 text-corps-large text-secondaire">
        Vous apparaissez dans une vidéo sans l&apos;avoir accepté, ou vous agissez pour une personne filmée ? Dès
        l&apos;envoi, la séquence est bloquée pendant que nous vérifions.
      </p>

      <form onSubmit={envoyer} noValidate className="mt-8 flex flex-col gap-5">
        <fieldset>
          <legend className="text-h3 font-semibold">Vous êtes</legend>
          <div className="mt-3 flex flex-col gap-3">
            {DEMANDEURS.map((d) => (
              <label
                key={d.valeur}
                className={cx(
                  "flex cursor-pointer items-center gap-4 rounded-xl border px-5 py-4",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-encre",
                  qui === d.valeur ? "border-encre bg-surface" : "border-bordure",
                )}
              >
                <input
                  type="radio"
                  name="qui"
                  value={d.valeur}
                  checked={qui === d.valeur}
                  onChange={() => setQui(d.valeur)}
                  className="size-5 accent-encre"
                />
                <span>
                  <span className="block text-corps font-medium text-encre">{d.libelle}</span>
                  {d.aide && <span className="block text-petit text-secondaire">{d.aide}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Champ libelle="Vidéo concernée" value={titre ?? "Cette vidéo"} readOnly />
          <Champ
            libelle="Moment où vous apparaissez"
            placeholder="de 0:15 à 0:23"
            maxLength={100}
            value={moment}
            onChange={(e) => setMoment(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="message-retrait" className="text-petit font-medium text-encre">
            Votre message
          </label>
          <textarea
            id="message-retrait"
            rows={4}
            maxLength={4500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className={cx(classesSaisie, "h-auto py-3")}
          />
        </div>

        <Champ
          libelle="Comment vous répondre (facultatif)"
          aide="Une adresse e-mail ou un numéro de téléphone. Mode démo : aucun message n'est envoyé."
          value={contact}
          maxLength={200}
          onChange={(e) => setContact(e.target.value)}
        />

        <div className="flex flex-wrap items-center gap-4 rounded-xl border-2 border-dashed border-bordure-forte px-5 py-4">
          <Upload aria-hidden="true" className="size-5 shrink-0 text-encre" strokeWidth={1.75} />
          <div className="min-w-0 flex-1">
            <p className="text-corps font-medium text-encre">Votre pièce d&apos;identité</p>
            <p id="aide-piece" className="text-petit text-secondaire">
              {piece
                ? piece.name
                : "Elle sert seulement à vérifier la demande, puis elle est supprimée."}
            </p>
          </div>
          <input
            ref={champFichier}
            type="file"
            accept=".pdf,image/jpeg,image/png"
            className="sr-only"
            aria-label="Votre pièce d'identité"
            aria-describedby="aide-piece"
            onChange={(e) => setPiece(e.target.files?.[0] ?? null)}
          />
          <Bouton variante="secondaire" onClick={() => champFichier.current?.click()}>
            Choisir un fichier
          </Bouton>
        </div>

        <CaseACocher
          libelle="Je certifie que ces informations sont exactes"
          checked={certifie}
          onChange={(e) => setCertifie(e.target.checked)}
        />
        {erreur && (
          <p role="alert" className="text-petit text-erreur">
            {erreur}
          </p>
        )}
        <Bouton type="submit" disabled={!pret} className="w-full">
          {envoi ? "Envoi…" : "Envoyer la demande"}
        </Bouton>
      </form>
    </div>
  );
}

/** État envoyé : la séquence est déjà bloquée, l'équipe vérifie. */
function DemandeEnvoyee() {
  const etapes = [
    { icone: Lock, titre: "Séquence bloquée dès maintenant", texte: "Elle n'apparaît plus dans la recherche, et ses licences sont suspendues." },
    { icone: Clock, titre: "Vérification par l'équipe Eterna", texte: "Votre pièce d'identité est supprimée dès la décision." },
    { icone: Check, titre: "Décision inscrite au journal", texte: "Mode démo : aucun e-mail n'est envoyé ; l'équipe vous répond au contact indiqué." },
  ];
  return (
    <div role="status" className="mx-auto max-w-[640px] px-6 pt-24 pb-28">
      <span aria-hidden="true" className="inline-flex size-14 items-center justify-center rounded-full bg-surface text-succes">
        <Check className="size-6" strokeWidth={2} />
      </span>
      <h1 className="mt-6 text-h1 font-semibold">Demande envoyée</h1>
      <ol className="mt-8 flex flex-col gap-5">
        {etapes.map(({ icone: Icone, titre, texte }, i) => (
          <li key={titre} className="flex gap-4">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-petit font-medium">
              {i + 1}
            </span>
            <div>
              <p className="flex items-center gap-2 text-corps font-medium text-encre">
                <Icone aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {titre}
              </p>
              <p className="text-petit text-secondaire">{texte}</p>
            </div>
          </li>
        ))}
      </ol>
      <LienBouton href="/" variante="secondaire" className="mt-8">
        Retour à l&apos;accueil
      </LienBouton>
    </div>
  );
}
