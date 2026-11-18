"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { message } from "@/components/Parametres";
import { api } from "@/lib/api";

/** Choix du nouveau mot de passe ; toutes les sessions du compte sont fermées ensuite. */
export function PageNouveauMotDePasseClient({ jeton }: { jeton: string }) {
  const [fini, setFini] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function valider(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const d = new FormData(evenement.currentTarget);
    const motDePasse = String(d.get("mot_de_passe") ?? "");
    if (motDePasse.length < 8) return setErreur("Le mot de passe doit faire au moins 8 caractères.");
    if (motDePasse !== String(d.get("confirmation") ?? "")) return setErreur("Les deux mots de passe ne sont pas identiques.");
    setOccupe(true);
    setErreur(null);
    try {
      await api.creer("/comptes/mot-de-passe/reinitialiser", { jeton, mot_de_passe: motDePasse });
      setFini(true);
    } catch (e) {
      setErreur(message(e, "Le mot de passe n'a pas pu être changé. Réessayez."));
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="mx-auto max-w-[480px] px-6 py-16">
      <h1 className="text-h1 font-semibold text-encre">Nouveau mot de passe</h1>
      {!jeton ? (
        <div className="mt-8 rounded-2xl bg-surface p-7">
          <p className="text-corps text-encre">Ce lien est incomplet. Demandez-en un nouveau.</p>
          <LienBouton href="/mot-de-passe-oublie" variante="secondaire" className="mt-5">
            Mot de passe oublié
          </LienBouton>
        </div>
      ) : fini ? (
        <div role="status" className="mt-8 rounded-2xl bg-surface p-7">
          <CheckCircle2 aria-hidden="true" className="size-7 text-succes" strokeWidth={1.5} />
          <p className="mt-4 text-corps text-encre">
            Votre mot de passe est changé. Par sécurité, tous vos appareils ont été déconnectés.
          </p>
          <LienBouton href="/connexion" className="mt-6">
            Se connecter
          </LienBouton>
        </div>
      ) : (
        <form onSubmit={valider} className="mt-8 flex flex-col gap-6" noValidate>
          <Champ
            libelle="Nouveau mot de passe"
            name="mot_de_passe"
            type="password"
            autoComplete="new-password"
            aide="Au moins 8 caractères."
            required
          />
          <Champ libelle="Confirmez le mot de passe" name="confirmation" type="password" autoComplete="new-password" required />
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}{" "}
              {erreur.includes("plus valable") && (
                <Link href="/mot-de-passe-oublie" className="underline">
                  Demander un nouveau lien
                </Link>
              )}
            </p>
          )}
          <Bouton type="submit" disabled={occupe}>
            {occupe ? "Enregistrement…" : "Enregistrer le mot de passe"}
          </Bouton>
        </form>
      )}
    </div>
  );
}
