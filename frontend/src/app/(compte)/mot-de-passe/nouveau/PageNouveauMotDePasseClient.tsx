"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { message } from "@/components/Parametres";
import { api, ErreurApi } from "@/lib/api";

/** Choix du nouveau mot de passe ; toutes les sessions du compte sont fermées ensuite. */
export function PageNouveauMotDePasseClient({ jeton }: { jeton: string }) {
  const t = useTranslations("nouveau_mot_de_passe");
  const [fini, setFini] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Lien expiré ou déjà servi : l'API répond 400 (un mot de passe refusé donnerait 422).
  const [lienPerime, setLienPerime] = useState(false);

  async function valider(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const d = new FormData(evenement.currentTarget);
    const motDePasse = String(d.get("mot_de_passe") ?? "");
    if (motDePasse.length < 8) return setErreur(t("trop_court"));
    if (motDePasse !== String(d.get("confirmation") ?? "")) return setErreur(t("differents"));
    setOccupe(true);
    setErreur(null);
    setLienPerime(false);
    try {
      await api.creer("/comptes/mot-de-passe/reinitialiser", { jeton, mot_de_passe: motDePasse });
      setFini(true);
    } catch (e) {
      setLienPerime(e instanceof ErreurApi && e.statut === 400);
      setErreur(message(e, t("echec")));
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="mx-auto max-w-[480px] px-6 py-16">
      <h1 className="text-h1 font-semibold text-encre">{t("titre")}</h1>
      {!jeton ? (
        <div className="mt-8 rounded-2xl bg-surface p-7">
          <p className="text-corps text-encre">{t("lien_incomplet")}</p>
          <LienBouton href="/mot-de-passe-oublie" variante="secondaire" className="mt-5">
            {t("mot_de_passe_oublie")}
          </LienBouton>
        </div>
      ) : fini ? (
        <div role="status" className="mt-8 rounded-2xl bg-surface p-7">
          <CheckCircle2 aria-hidden="true" className="size-7 text-succes" strokeWidth={1.5} />
          <p className="mt-4 text-corps text-encre">
            {t("change")}
          </p>
          <LienBouton href="/connexion" className="mt-6">
            {t("se_connecter")}
          </LienBouton>
        </div>
      ) : (
        <form onSubmit={valider} className="mt-8 flex flex-col gap-6" noValidate>
          <Champ
            libelle={t("nouveau")}
            name="mot_de_passe"
            type="password"
            autoComplete="new-password"
            aide={t("aide")}
            required
          />
          <Champ libelle={t("confirmation")} name="confirmation" type="password" autoComplete="new-password" required />
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}{" "}
              {lienPerime && (
                <Link href="/mot-de-passe-oublie" className="underline">
                  {t("demander_lien")}
                </Link>
              )}
            </p>
          )}
          <Bouton type="submit" disabled={occupe}>
            {occupe ? t("enregistrement") : t("enregistrer")}
          </Bouton>
        </form>
      )}
    </div>
  );
}
