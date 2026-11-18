"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Bouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";

/** Formulaire « Mot de passe oublié » ; la réponse ne dit jamais si l'adresse a un compte. */
export function PageMotDePasseOublieClient() {
  const [envoye, setEnvoye] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const email = String(new FormData(evenement.currentTarget).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErreur("Saisissez une adresse e-mail valide.");
    setOccupe(true);
    setErreur(null);
    try {
      await api.creer("/comptes/mot-de-passe-oublie", { email });
      setEnvoye(true);
    } catch (e) {
      setErreur(
        e instanceof ErreurApi && e.statut === 429
          ? "Trop de demandes en peu de temps. Réessayez dans une heure."
          : "La demande n'a pas pu être envoyée. Réessayez dans un instant.",
      );
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="mx-auto max-w-[480px] px-6 py-16">
      <h1 className="text-h1 font-semibold text-encre">Mot de passe oublié</h1>
      {envoye ? (
        <div role="status" className="mt-8 rounded-2xl bg-surface p-7">
          <MailCheck aria-hidden="true" className="size-7 text-encre" strokeWidth={1.5} />
          <p className="mt-4 text-corps text-encre">
            Si un compte existe pour cette adresse, un lien pour choisir un nouveau mot de passe vient d&apos;être
            préparé. Il est valable 30 minutes et ne sert qu&apos;une fois.
          </p>
          <p className="mt-3 text-petit text-secondaire">
            Mode démo : aucun e-mail n&apos;est envoyé. Le lien est inscrit dans le journal du serveur, que
            l&apos;équipe Eterna peut vous transmettre.
          </p>
          <Link href="/connexion" className="mt-6 inline-block text-petit font-medium text-encre underline underline-offset-2">
            Retour à la connexion
          </Link>
        </div>
      ) : (
        <form onSubmit={envoyer} className="mt-8 flex flex-col gap-6" noValidate>
          <p className="text-corps text-secondaire">
            Indiquez l&apos;adresse e-mail de votre compte : nous préparons un lien pour choisir un nouveau mot de passe.
          </p>
          <Champ
            libelle="E-mail"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="nom@exemple.com"
            required
            erreur={erreur ?? undefined}
          />
          <Bouton type="submit" disabled={occupe}>
            {occupe ? "Envoi…" : "Recevoir un lien"}
          </Bouton>
          <Link href="/connexion" className="text-center text-petit text-secondaire underline underline-offset-2 hover:text-encre">
            Retour à la connexion
          </Link>
        </form>
      )}
    </div>
  );
}
