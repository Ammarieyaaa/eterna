"use client";

import Link from "next/link";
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

export const FREQUENCES = {
  mensuel: "Chaque mois, le 1er",
  trimestriel: "Chaque trimestre, le 1er",
} as const;

const lienClasse = "rounded-sm text-petit font-medium text-encre underline underline-offset-2 hover:no-underline";

/** C13 · Organisation, signature, virements, sécurité, retrait de toutes les archives. */
export function PageParametresArchiveurClient() {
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
      <h1 className="text-h1 font-semibold">Paramètres</h1>
      {etat === "chargement" && <EtatEcran etat="chargement" />}
      {etat === "erreur" && <EtatEcran etat="erreur" message="Vos paramètres n'ont pas pu être chargés." reessayer={charger} />}
      {etat === "pret" && p && (
        <>
          <Verification p={p} miseAJour={setP} />
          <Carte id="organisation" titre="Organisation">
            <LigneModifiable
              libelle="Nom"
              valeur={p.organisation}
              enregistrer={(organisation) => modifierCompte({ organisation })}
            />
            <LigneModifiable libelle="Représentant·e" valeur={p.representant} enregistrer={(nom) => modifierCompte({ nom })} />
            <Ligne
              libelle="E-mail"
              valeur={p.email}
              action={
                <Link href="/contact" className={lienClasse}>
                  Modifier
                </Link>
              }
            />
          </Carte>

          <Carte id="signature" titre="Signature" intro="Le code reçu par e-mail sert à signer chaque archive avant sa publication.">
            <LigneModifiable
              libelle="Téléphone"
              valeur={p.telephone ? telephoneMasque(p.telephone) : null}
              vide="Non renseigné : indispensable pour signer"
              type="tel"
              aide="Avec l'indicatif, par exemple +216 20 123 456."
              enregistrer={(telephone) => modifierCompte({ telephone })}
            />
          </Carte>

          <Carte id="virements" titre="Virements" intro="Vous recevez 70 % de chaque licence vendue. Mode démo : aucun virement réel n'est effectué.">
            <LigneModifiable
              libelle="Compte bancaire"
              valeur={p.rib_fin ? `RIB se terminant par ${p.rib_fin}` : null}
              vide="Aucun compte : vos revenus vous attendent"
              aide="RIB de 20 chiffres ou IBAN tunisien. Seuls les 4 derniers chiffres seront affichés."
              avecMotDePasse
              enregistrer={(rib, mot_de_passe) => modifierVirements({ rib, mot_de_passe })}
            />
            <Frequence valeur={p.frequence_virement} enregistrer={(frequence_virement) => modifierVirements({ frequence_virement })} />
          </Carte>

          <Carte id="securite" titre="Connexion et sécurité">
            <LigneMotDePasse />
            <Ligne
              libelle="Membres de l'équipe"
              valeur={`${p.representant} (vous)`}
              action={
                <Link href="/contact" className={lienClasse}>
                  Ajouter un membre
                </Link>
              }
            />
          </Carte>

          <Carte id="archives" titre="Mes archives">
            <RetirerTout publiees={p.archives_publiees} />
          </Carte>

          <div>
            <Bouton variante="secondaire" onClick={seDeconnecter}>
              Se déconnecter
            </Bouton>
          </div>
        </>
      )}
    </div>
  );
}

function Frequence({ valeur, enregistrer }: { valeur: ParametresArchiveur["frequence_virement"]; enregistrer: (v: string) => Promise<void> }) {
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  if (!edition) {
    return (
      <Ligne
        libelle="Fréquence"
        valeur={FREQUENCES[valeur]}
        action={
          <button type="button" className={lienClasse} onClick={() => setEdition(true)}>
            Modifier
          </button>
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-3 py-4">
      <label htmlFor="frequence" className="text-petit font-medium text-encre">
        Fréquence des virements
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
            setErreur(message(err, "L'enregistrement a échoué. Réessayez."));
          }
        }}
      >
        {Object.entries(FREQUENCES).map(([v, libelle]) => (
          <option key={v} value={v}>
            {libelle}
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
      setErreur(message(e, "Le retrait a échoué. Réessayez."));
    } finally {
      setOccupe(false);
    }
  }

  return (
    <>
      <Ligne
        libelle="Retirer toutes mes archives"
        valeur="Les licences déjà vendues restent valables jusqu'à leur fin"
        action={
          !confirmation &&
          fait === null && (
            <button
              type="button"
              className="rounded-sm text-petit font-medium text-erreur underline underline-offset-2 hover:no-underline"
              onClick={() => setConfirmation(true)}
            >
              Tout retirer
            </button>
          )
        }
      />
      {fait !== null && (
        <p role="status" className="py-4 text-corps text-encre">
          {fait === 0 ? "Aucune archive à retirer." : `${fait} archive${fait > 1 ? "s" : ""} retirée${fait > 1 ? "s" : ""} : plus rien n'est visible ni vendu.`}
        </p>
      )}
      {confirmation && (
        <form onSubmit={retirer} role="group" aria-label="Confirmer le retrait" className="flex flex-col gap-4 rounded-xl bg-surface p-5">
          <p className="text-corps text-encre">
            {publiees > 0
              ? `Vos ${publiees} archive${publiees > 1 ? "s" : ""} publiée${publiees > 1 ? "s" : ""} disparaîtront de la recherche tout de suite.`
              : "Toutes vos archives seront retirées."}{" "}
            Cette action est inscrite au journal.
          </p>
          <Champ libelle="Votre mot de passe, pour confirmer" name="mot_de_passe" type="password" autoComplete="current-password" required autoFocus />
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
              {occupe ? "Retrait…" : "Retirer toutes mes archives"}
            </button>
            <Bouton variante="secondaire" taille="petit" onClick={() => (setConfirmation(false), setErreur(null))}>
              Annuler
            </Bouton>
          </div>
        </form>
      )}
    </>
  );
}

function Verification({ p, miseAJour }: { p: ParametresArchiveur; miseAJour: (p: ParametresArchiveur) => void }) {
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
      setErreur(message(e, "Le document n'a pas pu être envoyé. Réessayez."));
    } finally {
      setOccupe(false);
    }
  }

  const statut =
    p.statut_verification === "verifie" ? (
      <Badge etat="valide">Compte vérifié</Badge>
    ) : p.statut_verification === "refuse" ? (
      <Badge etat="bloque">Vérification refusée</Badge>
    ) : (
      <Badge etat="non-relu">En cours de vérification</Badge>
    );
  return (
    <Carte
      id="verification"
      titre="Vérification du compte"
      intro="L'équipe Eterna vérifie chaque archiveur avant sa première publication : statuts, preuve de droits ou pièce d'identité."
    >
      <Ligne libelle="Statut" valeur={statut} />
      {p.statut_verification === "refuse" && p.motif_verification && (
        <Ligne libelle="Motif" valeur={p.motif_verification} />
      )}
      {p.statut_verification !== "verifie" && (
        <div className="flex flex-col gap-2 py-4">
          <label htmlFor="document-verification" className="text-corps text-secondaire">
            {p.document_envoye ? "Remplacer le document envoyé" : "Envoyer un document (PDF, JPEG ou PNG, 10 Mo au plus)"}
          </label>
          <input
            id="document-verification"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            disabled={occupe}
            onChange={(e) => envoyer(e.target.files?.[0])}
            className="text-petit file:mr-4 file:h-10 file:rounded-full file:border file:border-bordure-forte file:bg-fond file:px-4 file:text-petit file:font-medium file:text-encre"
          />
          {p.document_envoye && !occupe && <p className="text-petit text-succes">Document reçu : l&apos;équipe l&apos;examine.</p>}
          {occupe && <p className="text-petit text-secondaire">Envoi…</p>}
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
