"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { Champ, classesSaisie } from "@/components/Champ";
import { EtatEcran } from "@/components/EtatEcran";
import { Carte, Ligne, LigneModifiable, LigneMotDePasse, message } from "@/components/Parametres";
import { seDeconnecter } from "@/components/deconnexion";
import { api } from "@/lib/api";
import { telephoneMasque } from "@/lib/verification";

export type ParametresArchiveur = {
  organisation: string | null;
  representant: string;
  email: string;
  telephone: string | null;
  rib_fin: string | null;
  frequence_virement: "mensuel" | "trimestriel";
  archives_publiees: number;
  statut_verification: "a_verifier" | "verifie" | "refuse";
  motif_verification: string | null;
  document_envoye: boolean;
};

/** Fréquences des virements (libellés : « parametres_archiveur.frequences.<valeur> »). */
export const FREQUENCES = ["mensuel", "trimestriel"] as const;

const lienClasse = "rounded-sm text-petit font-medium text-encre underline underline-offset-2 hover:no-underline";

/** C13 · Organisation, signature, virements, sécurité, retrait de toutes les archives. */
export function PageParametresArchiveurClient() {
  const t = useTranslations("parametres_archiveur");
  const [p, setP] = useState<ParametresArchiveur | null>(null);
  const [etat, setEtat] = useState<"chargement" | "pret" | "erreur">("chargement");

  const charger = useCallback(() => {
    setEtat("chargement");
    api
      .lire<ParametresArchiveur>("/archiveur/parametres")
      .then((r) => (setP(r), setEtat("pret")))
      .catch(() => setEtat("erreur"));
  }, []);
  useEffect(charger, [charger]);

  async function modifierCompte(champs: Record<string, string>) {
    await api.modifier("/comptes/moi", champs);
    setP(await api.lire<ParametresArchiveur>("/archiveur/parametres"));
  }

  async function modifierVirements(champs: Partial<{ rib: string; mot_de_passe: string; frequence_virement: string }>) {
    setP(await api.modifier<ParametresArchiveur>("/archiveur/parametres", champs));
  }

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <h1 className="text-h1 font-semibold">{t("titre")}</h1>
      {etat === "chargement" && <EtatEcran etat="chargement" />}
      {etat === "erreur" && <EtatEcran etat="erreur" message={t("erreur_chargement")} reessayer={charger} />}
      {etat === "pret" && p && (
        <>
          <Verification p={p} miseAJour={setP} />
          <Carte id="organisation" titre={t("organisation")}>
            <LigneModifiable
              libelle={t("nom")}
              valeur={p.organisation}
              enregistrer={(organisation) => modifierCompte({ organisation })}
            />
            <LigneModifiable libelle={t("representant")} valeur={p.representant} enregistrer={(nom) => modifierCompte({ nom })} />
            <Ligne
              libelle={t("email")}
              valeur={<span dir="ltr">{p.email}</span>}
              action={
                <Link href="/contact" className={lienClasse}>
                  {t("modifier")}
                </Link>
              }
            />
            <LigneModifiable
              libelle={t("telephone")}
              valeur={p.telephone ? telephoneMasque(p.telephone) : null}
              valeurEdition={p.telephone}
              vide={t("telephone_vide")}
              type="tel"
              dir="ltr"
              aide={t("telephone_aide")}
              enregistrer={(telephone) => modifierCompte({ telephone })}
            />
          </Carte>

          {/* Le code de signature part par e-mail (API : /archives/{id}/signature/code). */}
          <Carte id="signature" titre={t("signature")} intro={t("signature_intro")}>
            <Ligne libelle={t("code_envoye_a")} valeur={<span dir="ltr">{p.email}</span>} />
          </Carte>

          <Carte id="virements" titre={t("virements")} intro={t("virements_intro")}>
            <LigneModifiable
              libelle={t("compte_bancaire")}
              valeur={p.rib_fin ? t("rib_fin", { fin: p.rib_fin }) : null}
              vide={t("compte_vide")}
              valeurEdition=""
              dir="ltr"
              aide={t("compte_aide")}
              avecMotDePasse
              enregistrer={(rib, mot_de_passe) => modifierVirements({ rib, mot_de_passe })}
            />
            <Frequence valeur={p.frequence_virement} enregistrer={(frequence_virement) => modifierVirements({ frequence_virement })} />
          </Carte>

          <Carte id="securite" titre={t("securite")}>
            <LigneMotDePasse />
            <Ligne
              libelle={t("membres")}
              valeur={t("vous", { nom: p.representant })}
              action={
                <Link href="/contact" className={lienClasse}>
                  {t("ajouter_membre")}
                </Link>
              }
            />
          </Carte>

          <Carte id="archives" titre={t("mes_archives")}>
            <RetirerTout publiees={p.archives_publiees} />
          </Carte>

          <div>
            <Bouton variante="secondaire" onClick={seDeconnecter}>
              {t("se_deconnecter")}
            </Bouton>
          </div>
        </>
      )}
    </div>
  );
}

function Frequence({ valeur, enregistrer }: { valeur: ParametresArchiveur["frequence_virement"]; enregistrer: (v: string) => Promise<void> }) {
  const t = useTranslations("parametres_archiveur");
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  if (!edition) {
    return (
      <Ligne
        libelle={t("frequence")}
        valeur={t(`frequences.${valeur}`)}
        action={
          <button type="button" className={lienClasse} onClick={() => setEdition(true)}>
            {t("modifier")}
          </button>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-3 py-4">
      <label htmlFor="frequence" className="text-petit font-medium text-encre">
        {t("frequence_virements")}
      </label>
      <select
        id="frequence"
        defaultValue={valeur}
        className={classesSaisie}
        onChange={async (e) => {
          setErreur(null);
          try {
            await enregistrer(e.target.value);
            setEdition(false);
          } catch (err) {
            setErreur(message(err, t("enregistrement_echoue")));
          }
        }}
      >
        {FREQUENCES.map((v) => (
          <option key={v} value={v}>
            {t(`frequences.${v}`)}
          </option>
        ))}
      </select>
      {erreur && (
        <p role="alert" className="text-petit text-erreur">
          {erreur}
        </p>
      )}
    </div>
  );
}

function RetirerTout({ publiees }: { publiees: number }) {
  const t = useTranslations("parametres_archiveur");
  const [confirmation, setConfirmation] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState<number | null>(null);

  async function retirer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      const r = await api.creer<{ archives_retirees: number }>("/archiveur/retirer-tout", {
        mot_de_passe: String(new FormData(evenement.currentTarget).get("mot_de_passe") ?? ""),
      });
      setFait(r.archives_retirees);
      setConfirmation(false);
    } catch (e) {
      setErreur(message(e, t("retrait_echoue")));
    } finally {
      setOccupe(false);
    }
  }

  return (
    <>
      <Ligne
        libelle={t("retirer_tout")}
        valeur={t("retirer_tout_aide")}
        action={
          !confirmation &&
          fait === null && (
            <button
              type="button"
              className="rounded-sm text-petit font-medium text-erreur underline underline-offset-2 hover:no-underline"
              onClick={() => setConfirmation(true)}
            >
              {t("tout_retirer")}
            </button>
          )
        }
      />
      {fait !== null && (
        <p role="status" className="py-4 text-corps text-encre">
          {fait === 0 ? t("aucune_a_retirer") : t("retirees", { n: fait })}
        </p>
      )}
      {confirmation && (
        <form onSubmit={retirer} role="group" aria-label={t("confirmer_retrait")} className="flex flex-col gap-4 rounded-xl bg-surface p-5">
          <p className="text-corps text-encre">
            {publiees > 0 ? t("publiees_disparaitront", { n: publiees }) : t("toutes_retirees")} {t("inscrit_journal")}
          </p>
          <Champ libelle={t("mot_de_passe_confirmer")} name="mot_de_passe" type="password" autoComplete="current-password" required autoFocus />
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={occupe}
              className="h-10 rounded-full bg-erreur px-5 text-petit font-medium text-inverse hover:opacity-90 disabled:opacity-60"
            >
              {occupe ? t("retrait_en_cours") : t("retirer_tout")}
            </button>
            <Bouton variante="secondaire" taille="petit" onClick={() => (setConfirmation(false), setErreur(null))}>
              {t("annuler")}
            </Bouton>
          </div>
        </form>
      )}
    </>
  );
}

function Verification({ p, miseAJour }: { p: ParametresArchiveur; miseAJour: (p: ParametresArchiveur) => void }) {
  const t = useTranslations("parametres_archiveur");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function envoyer(fichier: File | undefined) {
    if (!fichier) return;
    setOccupe(true);
    setErreur(null);
    const donnees = new FormData();
    donnees.append("document", fichier);
    try {
      miseAJour(await api.creer<ParametresArchiveur>("/archiveur/document", donnees));
    } catch (e) {
      setErreur(message(e, t("document_echec")));
    } finally {
      setOccupe(false);
    }
  }

  const statut =
    p.statut_verification === "verifie" ? (
      <Badge etat="valide">{t("statuts.verifie")}</Badge>
    ) : p.statut_verification === "refuse" ? (
      <Badge etat="bloque">{t("statuts.refuse")}</Badge>
    ) : (
      <Badge etat="non-relu">{t("statuts.a_verifier")}</Badge>
    );
  return (
    <Carte
      id="verification"
      titre={t("verification_titre")}
      intro={t("verification_intro")}
    >
      <Ligne libelle={t("statut")} valeur={statut} />
      {p.statut_verification === "refuse" && p.motif_verification && (
        <Ligne libelle={t("motif")} valeur={<span dir="auto">{p.motif_verification}</span>} />
      )}
      {p.statut_verification !== "verifie" && (
        <div className="flex flex-col gap-2 py-4">
          <label htmlFor="document-verification" className="text-corps text-secondaire">
            {p.document_envoye ? t("remplacer_document") : t("envoyer_document")}
          </label>
          <input
            id="document-verification"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            disabled={occupe}
            onChange={(e) => envoyer(e.target.files?.[0])}
            className="text-petit file:me-4 file:h-10 file:rounded-full file:border file:border-bordure-forte file:bg-fond file:px-4 file:text-petit file:font-medium file:text-encre"
          />
          {p.document_envoye && !occupe && <p className="text-petit text-succes">{t("document_recu")}</p>}
          {occupe && <p className="text-petit text-secondaire">{t("envoi")}</p>}
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
        </div>
      )}
    </Carte>
  );
}
