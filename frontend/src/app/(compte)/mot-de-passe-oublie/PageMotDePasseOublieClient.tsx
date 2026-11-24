"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Bouton } from "@/components/Bouton";
import { Champ } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";

/** Formulaire « Mot de passe oublié » ; la réponse ne dit jamais si l'adresse a un compte. */
export function PageMotDePasseOublieClient() {
  const t = useTranslations("mot_de_passe_oublie");
  // null : pas encore envoyé ; sinon, si le serveur envoie vraiment des e-mails.
  const [envoye, setEnvoye] = useState<{ parCourriel: boolean } | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const email = String(new FormData(evenement.currentTarget).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErreur(t("email_invalide"));
    setOccupe(true);
    setErreur(null);
    try {
      const reponse = await api.creer<{ par_courriel?: boolean }>("/comptes/mot-de-passe-oublie", { email });
      setEnvoye({ parCourriel: reponse.par_courriel === true });
    } catch (e) {
      setErreur(
        e instanceof ErreurApi && e.statut === 429
          ? t("trop_de_demandes")
          : t("echec_envoi"),
      );
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="mx-auto max-w-[480px] px-6 py-16">
      <h1 className="text-h1 font-semibold text-encre">{t("titre")}</h1>
      {envoye ? (
        <div role="status" className="mt-8 rounded-2xl bg-surface p-7">
          <MailCheck aria-hidden="true" className="size-7 text-encre" strokeWidth={1.5} />
          <p className="mt-4 text-corps text-encre">{envoye.parCourriel ? t("envoye_courriel") : t("envoye")}</p>
          {!envoye.parCourriel && <p className="mt-3 text-petit text-secondaire">{t("mode_demo")}</p>}
          <Link href="/connexion" className="mt-6 inline-block text-petit font-medium text-encre underline underline-offset-2">
            {t("retour_connexion")}
          </Link>
        </div>
      ) : (
        <form onSubmit={envoyer} className="mt-8 flex flex-col gap-6" noValidate>
          <p className="text-corps text-secondaire">{t("intro")}</p>
          <Champ
            libelle={t("email")}
            name="email"
            type="email"
            autoComplete="email"
            placeholder={t("exemple_email")}
            required
            erreur={erreur ?? undefined}
          />
          <Bouton type="submit" disabled={occupe}>
            {occupe ? t("envoi") : t("recevoir_lien")}
          </Bouton>
          <Link href="/connexion" className="text-center text-petit text-secondaire underline underline-offset-2 hover:text-encre">
            {t("retour_connexion")}
          </Link>
        </form>
      )}
    </div>
  );
}
