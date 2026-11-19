"use client";

import { CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { Champ, classesSaisie } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";

export const SUJETS = [
  { valeur: "question", libelle: "Une question sur Eterna" },
  { valeur: "archives", libelle: "Je garde des archives à déposer" },
  { valeur: "droits", libelle: "Droits, accord ou retrait d'une vidéo" },
  { valeur: "presse", libelle: "Presse ou partenariat" },
  { valeur: "autre", libelle: "Autre chose" },
] as const;

type Props = { nom: string; courriel: string };

/** Formulaire « Nous écrire » ; une fois envoyé, l'équipe le voit dans son tableau de bord (D1). */
export function PageContactClient({ nom, courriel }: Props) {
  const [envoye, setEnvoye] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    setOccupe(true);
    setErreur(null);
    try {
      await api.creer("/contact", {
        nom: String(donnees.get("nom") ?? ""),
        email: String(donnees.get("email") ?? ""),
        sujet: String(donnees.get("sujet") ?? "question"),
        message: String(donnees.get("message") ?? ""),
      });
      setEnvoye(true);
    } catch (e) {
      setErreur(
        e instanceof ErreurApi && e.statut === 422
          ? "Vérifiez votre adresse e-mail et écrivez un message d'au moins 10 caractères."
          : e instanceof ErreurApi && e.statut === 429
            ? "Vous avez envoyé plusieurs messages en peu de temps. Réessayez dans une heure."
            : "Le message n'a pas pu être envoyé. Réessayez dans un instant.",
      );
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] px-6 py-14">
      <h1 className="text-h1 font-semibold text-encre">Nous écrire</h1>
      <p className="mt-3 text-corps text-secondaire">
        Une question, des archives à déposer, un doute sur une vidéo ? L&apos;équipe Eterna lit chaque message et vous
        répond à l&apos;adresse indiquée.
      </p>
      <p className="mt-2 text-petit text-secondaire">
        Vous apparaissez dans une vidéo et voulez qu&apos;elle soit retirée ? Utilisez « Demander le retrait » sous la
        vidéo : la séquence est bloquée tout de suite.
      </p>

      {envoye ? (
        <div role="status" className="mt-10 rounded-2xl border border-bordure bg-surface p-8">
          <CheckCircle2 aria-hidden="true" className="size-8 text-succes" strokeWidth={1.5} />
          <h2 className="mt-4 text-h2 font-semibold text-encre">Message envoyé</h2>
          <p className="mt-2 text-corps text-secondaire">
            L&apos;équipe Eterna le lit dans son espace et vous répond par e-mail, en général sous 72 h.
          </p>
          <LienBouton href="/" variante="secondaire" className="mt-6">
            Retour à l&apos;accueil
          </LienBouton>
        </div>
      ) : (
        <form onSubmit={envoyer} className="mt-10 flex flex-col gap-6 rounded-2xl border border-bordure bg-surface p-6 sm:p-8" noValidate>
          <div className="grid gap-6 sm:grid-cols-2">
            <Champ libelle="Votre nom" name="nom" defaultValue={nom} required autoComplete="name" />
            <Champ libelle="Votre e-mail" name="email" type="email" defaultValue={courriel} required autoComplete="email" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contact-sujet" className="text-petit font-medium text-encre">
              Sujet
            </label>
            <select id="contact-sujet" name="sujet" defaultValue="question" className={classesSaisie}>
              {SUJETS.map((s) => (
                <option key={s.valeur} value={s.valeur}>
                  {s.libelle}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contact-message" className="text-petit font-medium text-encre">
              Votre message
            </label>
            <textarea
              id="contact-message"
              name="message"
              required
              minLength={10}
              maxLength={5000}
              rows={7}
              className={`${classesSaisie} h-auto py-3`}
            />
          </div>
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
          <div>
            <Bouton type="submit" disabled={occupe}>
              {occupe ? "Envoi…" : "Envoyer le message"}
            </Bouton>
          </div>
        </form>
      )}
    </div>
  );
}
