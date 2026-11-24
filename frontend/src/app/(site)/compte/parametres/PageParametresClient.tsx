"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import {
  Carte,
  Confidentialite,
  Ligne,
  LigneModifiable,
  LigneMotDePasse,
  LigneSessions,
  MenuParametres,
  Notifications,
  type Compte,
} from "@/components/Parametres";
import { seDeconnecter } from "@/components/deconnexion";
import { SelecteurLangue } from "@/components/SelecteurLangue";
import { NOMS_LANGUES, normaliserLocale } from "@/lib/i18n";
import { api } from "@/lib/api";

const SECTIONS = ["profil", "securite", "paiement", "notifications", "confidentialite"] as const;

/** Préférences de notification du créateur (clés de l'API) ; libellés : « parametres_createur.notifications.<cle> ». */
export const NOTIFICATIONS_CREATEUR = [
  { cle: "demandes", parDefaut: true },
  { cle: "licences", parDefaut: true },
  { cle: "nouveautes", parDefaut: false },
] as const;

const lienClasse = "rounded-sm text-petit font-medium text-encre underline underline-offset-2 hover:no-underline";

/** B10 · Profil, sécurité, paiement, notifications, confidentialité (maquette docs/maquettes/B10.jpg). */
export function PageParametresClient() {
  const t = useTranslations("parametres_createur");
  const locale = normaliserLocale(useLocale());
  const [compte, setCompte] = useState<Compte | null>(null);
  const [etat, setEtat] = useState<"chargement" | "pret" | "erreur">("chargement");

  const charger = useCallback(() => {
    setEtat("chargement");
    api
      .lire<Compte>("/comptes/moi")
      .then((c) => (setCompte(c), setEtat("pret")))
      .catch(() => setEtat("erreur"));
  }, []);
  useEffect(charger, [charger]);

  async function modifier(champs: Partial<Compte>) {
    setCompte(await api.modifier<Compte>("/comptes/moi", champs));
  }

  return (
    <div className="mx-auto max-w-[1440px] px-6 py-12 lg:px-16">
      <h1 className="text-h1 font-semibold text-encre">{t("titre")}</h1>
      {etat === "chargement" && <EtatEcran etat="chargement" className="mt-10" />}
      {etat === "erreur" && (
        <EtatEcran etat="erreur" message={t("erreur")} reessayer={charger} className="mt-10" />
      )}
      {etat === "pret" && compte && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr] lg:gap-12">
          <MenuParametres sections={SECTIONS.map((id) => ({ id, libelle: t(`sections.${id}`) }))} />
          <div className="flex min-w-0 flex-col gap-6">
            <Carte id="profil" titre={t("sections.profil")}>
              <LigneModifiable libelle={t("nom")} valeur={compte.nom} enregistrer={(nom) => modifier({ nom })} />
              <LigneModifiable
                libelle={t("metier")}
                valeur={compte.organisation}
                vide={t("metier_vide")}
                enregistrer={(organisation) => modifier({ organisation })}
              />
              <Ligne
                libelle={t("email")}
                valeur={compte.email}
                action={
                  <Link href="/contact" className={lienClasse}>
                    {t("modifier")}
                  </Link>
                }
              />
              {/* La langue réelle de l'interface, qu'on change ici aussi. */}
              <Ligne libelle={t("langue")} valeur={<span lang={locale}>{NOMS_LANGUES[locale]}</span>} action={<SelecteurLangue />} />
            </Carte>

            <Carte id="securite" titre={t("sections.securite")}>
              <LigneMotDePasse />
              <LigneSessions />
            </Carte>

            <Carte id="paiement" titre={t("sections.paiement")}>
              <Ligne libelle={t("carte")} valeur={t("carte_aucune")} />
              <Ligne
                libelle={t("factures")}
                valeur={t("factures_detail")}
                action={
                  <Link href="/mon-espace?onglet=factures" className={lienClasse}>
                    {t("voir_factures")}
                  </Link>
                }
              />
            </Carte>

            <Carte
              id="notifications"
              titre={t("sections.notifications")}
              intro={t("notifications_intro")}
            >
              <Notifications
                compte={compte}
                choix={NOTIFICATIONS_CREATEUR.map((n) => ({ ...n, libelle: t(`notifications.${n.cle}`) }))}
              />
            </Carte>

            <Carte id="confidentialite" titre={t("sections.confidentialite")}>
              <Confidentialite texteSuppression={t("suppression")} />
            </Carte>

            <div>
              <Bouton variante="secondaire" onClick={seDeconnecter}>
                {t("se_deconnecter")}
              </Bouton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
