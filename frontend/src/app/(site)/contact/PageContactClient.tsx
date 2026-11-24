"use client";

import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Bouton, LienBouton } from "@/components/Bouton";
import { Champ, classesSaisie } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";

/** Sujets du message (valeurs de l'API) ; libellés : « contact.sujets.<valeur> ». */
export const SUJETS = ["question", "archives", "droits", "presse", "autre"] as const;

type Props = { nom: string; courriel: string };

/** Formulaire « Nous écrire » ; une fois envoyé, l'équipe le voit dans son tableau de bord (D1). */
export function PageContactClient({ nom, courriel }: Props) {
  const t = useTranslations("contact");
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
          ? t("erreur_saisie")
          : e instanceof ErreurApi && e.statut === 429
            ? t("erreur_trop")
            : t("erreur_envoi"),
      );
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div className="mx-auto max-w-[720px] px-6 py-14">
      <h1 className="text-h1 font-semibold text-encre">{t("titre")}</h1>
      <p className="mt-3 text-corps text-secondaire">{t("intro")}</p>
      <p className="mt-2 text-petit text-secondaire">{t("retrait")}</p>

      {envoye ? (
        <div role="status" className="mt-10 rounded-2xl border border-bordure bg-surface p-8">
          <CheckCircle2 aria-hidden="true" className="size-8 text-succes" strokeWidth={1.5} />
          <h2 className="mt-4 text-h2 font-semibold text-encre">{t("envoye")}</h2>
          <p className="mt-2 text-corps text-secondaire">{t("envoye_texte")}</p>
          <LienBouton href="/" variante="secondaire" className="mt-6">
            {t("retour_accueil")}
          </LienBouton>
        </div>
      ) : (
        <form onSubmit={envoyer} className="mt-10 flex flex-col gap-6 rounded-2xl border border-bordure bg-surface p-6 sm:p-8" noValidate>
          <div className="grid gap-6 sm:grid-cols-2">
            <Champ libelle={t("nom")} name="nom" defaultValue={nom} required autoComplete="name" />
            <Champ libelle={t("email")} name="email" type="email" defaultValue={courriel} required autoComplete="email" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contact-sujet" className="text-petit font-medium text-encre">
              {t("sujet")}
            </label>
            <select id="contact-sujet" name="sujet" defaultValue="question" className={classesSaisie}>
              {SUJETS.map((s) => (
                <option key={s} value={s}>
                  {t(`sujets.${s}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="contact-message" className="text-petit font-medium text-encre">
              {t("message")}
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
              {occupe ? t("envoi") : t("envoyer")}
            </Bouton>
          </div>
        </form>
      )}
    </div>
  );
}
