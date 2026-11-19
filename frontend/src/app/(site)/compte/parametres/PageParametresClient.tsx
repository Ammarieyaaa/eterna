"use client";

import Link from "next/link";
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
import { api } from "@/lib/api";

const SECTIONS = [
  { id: "profil", libelle: "Profil" },
  { id: "securite", libelle: "Connexion et sécurité" },
  { id: "paiement", libelle: "Paiement" },
  { id: "notifications", libelle: "Notifications" },
  { id: "confidentialite", libelle: "Confidentialité" },
] as const;

export const NOTIFICATIONS_CREATEUR = [
  { cle: "demandes", libelle: "La réponse à mes demandes de licence éducation", parDefaut: true },
  { cle: "licences", libelle: "Mes factures", parDefaut: true },
  { cle: "nouveautes", libelle: "Les nouvelles archives dans mes thèmes", parDefaut: false },
] as const;

const lienClasse = "rounded-sm text-petit font-medium text-encre underline underline-offset-2 hover:no-underline";

/** B10 · Profil, sécurité, paiement, notifications, confidentialité (maquette docs/maquettes/B10.jpg). */
export function PageParametresClient() {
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
      <h1 className="text-h1 font-semibold text-encre">Paramètres du compte</h1>
      {etat === "chargement" && <EtatEcran etat="chargement" className="mt-10" />}
      {etat === "erreur" && (
        <EtatEcran etat="erreur" message="Vos paramètres n'ont pas pu être chargés." reessayer={charger} className="mt-10" />
      )}
      {etat === "pret" && compte && (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr] lg:gap-12">
          <MenuParametres sections={SECTIONS} />
          <div className="flex min-w-0 flex-col gap-6">
            <Carte id="profil" titre="Profil">
              <LigneModifiable libelle="Nom" valeur={compte.nom} enregistrer={(nom) => modifier({ nom })} />
              <LigneModifiable
                libelle="Métier"
                valeur={compte.organisation}
                vide="Non renseigné (documentariste, enseignante…)"
                enregistrer={(organisation) => modifier({ organisation })}
              />
              <Ligne
                libelle="E-mail"
                valeur={compte.email}
                action={
                  <Link href="/contact" className={lienClasse}>
                    Modifier
                  </Link>
                }
              />
              <Ligne libelle="Langue du site" valeur="Français" />
            </Carte>

            <Carte id="securite" titre="Connexion et sécurité">
              <LigneMotDePasse />
              <LigneSessions />
            </Carte>

            <Carte id="paiement" titre="Paiement">
              <Ligne
                libelle="Carte enregistrée"
                valeur="Aucune : le paiement est simulé (mode démo), aucune donnée bancaire n'est gardée."
              />
              <Ligne
                libelle="Factures"
                valeur="Une facture PDF par licence achetée"
                action={
                  <Link href="/mon-espace?onglet=factures" className={lienClasse}>
                    Voir mes factures
                  </Link>
                }
              />
            </Carte>

            <Carte
              id="notifications"
              titre="Notifications"
              intro="Ce que nous vous envoyons par e-mail. Mode démo : vos choix sont enregistrés, aucun e-mail n'est envoyé."
            >
              <Notifications compte={compte} choix={NOTIFICATIONS_CREATEUR} />
            </Carte>

            <Carte id="confidentialite" titre="Confidentialité">
              <Confidentialite texteSuppression="Vos licences en cours restent valables jusqu'à leur fin" />
            </Carte>

            <div>
              <Bouton variante="secondaire" onClick={seDeconnecter}>
                Se déconnecter
              </Bouton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
