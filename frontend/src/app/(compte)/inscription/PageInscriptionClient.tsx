"use client";

import Link from "next/link";
import { LienDocument } from "@/components/LienDocument";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import type { Role } from "@/lib/utilisateur";
import { BoutonGoogle } from "@/components/BoutonGoogle";

type ReponseInscription = {
  id: string;
  email: string;
  nom: string;
  role: Role;
  organisation?: string | null;
  telephone?: string | null;
};

/** Après « Continuer avec Google » : adresse vérifiée par Google, à compléter ici. */
export type InscriptionGoogle = { jeton: string; email: string; nom: string };

export function PageInscriptionClient({ google }: { google?: InscriptionGoogle } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramProfil = searchParams.get("profil");
  const [profil, setProfil] = useState<"createur" | "archiveur">(
    paramProfil === "archiveur" ? "archiveur" : "createur",
  );

  const [nom, setNom] = useState(google?.nom ?? "");
  const [email, setEmail] = useState(google?.email ?? "");
  const [motDePasse, setMotDePasse] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [telephone, setTelephone] = useState("");

  // Cases à cocher selon le profil
  const [conditionsCreateurs, setConditionsCreateurs] = useState(false);
  const [conditionsArchiveurs, setConditionsArchiveurs] = useState(false);
  const [confidentialite, setConfidentialite] = useState(false);
  const [garantitDroits, setGarantitDroits] = useState(false);

  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [erreurEmail, setErreurEmail] = useState<string | null>(null);

  const conditionsRemplies =
    profil === "createur"
      ? conditionsCreateurs && confidentialite
      : conditionsArchiveurs && confidentialite && garantitDroits;

  async function gererSoumission(e: FormEvent) {
    e.preventDefault();
    if (!conditionsRemplies) return;
    if (!google && !courrielValide(email)) {
      setErreurEmail("Adresse e-mail invalide. Exemple : nom@exemple.com");
      document.getElementById("inscription-email")?.focus();
      return;
    }

    setErreur(null);
    setChargement(true);

    try {
      const commun = {
        nom: nom.trim(),
        role: profil,
        conditions_acceptees: true,
        organisation: profil === "archiveur" ? organisation.trim() : null,
        telephone: profil === "archiveur" ? telephone.trim() : null,
        garantit_droits: profil === "archiveur" ? garantitDroits : false,
      };
      const reponse = google
        ? await api.creer<ReponseInscription>("/comptes/google/inscription", { ...commun, jeton: google.jeton })
        : await api.creer<ReponseInscription>("/comptes/inscription", {
            ...commun,
            email: email.trim(),
            mot_de_passe: motDePasse,
          });

      // Redirection selon le rôle créé
      if (reponse.role === "archiveur") {
        router.push("/archiveur");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch (err) {
      if (err instanceof ErreurApi) {
        if (err.statut === 409) {
          setErreur("Cette adresse e-mail est déjà utilisée.");
        } else if (err.statut === 422 && JSON.stringify(err.details ?? "").includes("email")) {
          setErreurEmail("Adresse e-mail invalide. Exemple : nom@exemple.com");
        } else if (err.statut === 422) {
          setErreur(
            "Vérifiez les informations saisies et assurez-vous d'avoir accepté les conditions requises.",
          );
        } else {
          setErreur(
            err.message ?? "Une erreur est survenue lors de l'inscription.",
          );
        }
      } else {
        setErreur("Impossible de joindre Eterna. Vérifiez votre connexion.");
      }
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[520px] px-6 py-12 sm:py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-h1 font-semibold text-encre">
          {google ? "Compléter votre inscription" : "Créer un compte"}
        </h1>
        <p className="text-corps text-secondaire">
          {google
            ? "Votre adresse est vérifiée par Google. Choisissez votre profil et acceptez les conditions pour terminer."
            : "Rejoignez Eterna pour accéder aux archives audiovisuelles ou valoriser les vôtres."}
        </p>
      </div>

      {!google && (
        <>
          <div className="mt-8">
            <BoutonGoogle suite="/" />
          </div>
          <div className="relative mt-6 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-bordure" />
            </div>
            <span className="relative bg-fond px-3 text-petit text-secondaire">ou</span>
          </div>
        </>
      )}

      {/* Choix du profil */}
      <div className="mt-8 flex flex-col gap-2">
        <label className="text-petit font-medium text-encre">Votre profil</label>
        <div
          role="radiogroup"
          aria-label="Choix du profil"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={profil === "createur"}
            onClick={() => setProfil("createur")}
            className={cx(
              "flex flex-col items-start gap-1 rounded-xl border p-4 text-left transition-colors",
              profil === "createur"
                ? "border-encre bg-fond ring-1 ring-encre"
                : "border-bordure bg-surface hover:border-bordure-forte",
            )}
          >
            <span className="text-corps font-medium text-encre">
              Je cherche des archives
            </span>
            <span className="text-petit text-secondaire">
              Créateur, monteur, réalisateur
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={profil === "archiveur"}
            onClick={() => setProfil("archiveur")}
            className={cx(
              "flex flex-col items-start gap-1 rounded-xl border p-4 text-left transition-colors",
              profil === "archiveur"
                ? "border-encre bg-fond ring-1 ring-encre"
                : "border-bordure bg-surface hover:border-bordure-forte",
            )}
          >
            <span className="text-corps font-medium text-encre">
              Je dépose des archives
            </span>
            <span className="text-petit text-secondaire">
              Fonds, médias, cinémathèques
            </span>
          </button>
        </div>
      </div>

      {/* Formulaire d'inscription */}
      <form onSubmit={gererSoumission} className="mt-6 flex flex-col gap-5">
        <Champ
          libelle="Nom complet"
          id="inscription-nom"
          name="nom"
          autoComplete="name"
          required
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          placeholder="Ex. Nadia Benali"
        />

        <Champ
          libelle="E-mail"
          type="email"
          id="inscription-email"
          name="email"
          autoComplete="email"
          required
          readOnly={Boolean(google)}
          aide={google ? "Vérifiée par Google" : undefined}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setErreurEmail(null);
          }}
          onBlur={() => setErreurEmail(email.trim() && !courrielValide(email) ? "Adresse e-mail invalide. Exemple : nom@exemple.com" : null)}
          erreur={erreurEmail ?? undefined}
          placeholder="nom@exemple.com"
        />

        {!google && (
        <Champ
            libelle="Mot de passe"
            type="password"
            id="inscription-mot-de-passe"
            name="mot_de_passe"
            autoComplete="new-password"
            required
            minLength={8}
            aide="8 caractères minimum"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
          />
        )}

        {/* Champs spécifiques à l'archiveur */}
        {profil === "archiveur" && (
          <>
            <Champ
              libelle="Organisation ou fonds d'archives"
              id="inscription-organisation"
              name="organisation"
              required
              value={organisation}
              onChange={(e) => setOrganisation(e.target.value)}
              placeholder="Ex. Fonds Mémoire du Sud"
            />

            <Champ
              libelle="Numéro de téléphone"
              type="tel"
              id="inscription-telephone"
              name="telephone"
              autoComplete="tel"
              required
              aide="Pour recevoir les codes de confirmation et de signature"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              placeholder="+216 71 000 000"
            />
          </>
        )}

        {/* Cases à cocher éthiques selon le profil */}
        <div className="flex flex-col gap-3 rounded-xl border border-bordure bg-surface p-4">
          <p className="text-petit font-medium text-encre">Accords et conditions</p>

          {profil === "createur" ? (
            <>
              <CaseACocher
                id="case-conditions-createurs"
                checked={conditionsCreateurs}
                onChange={(e) => setConditionsCreateurs(e.target.checked)}
                libelle={
                  <span>
                    J&apos;accepte les{" "}
                    <LienDocument document="conditions" onglet="createurs" className="font-medium underline hover:text-encre/80 focus-visible:rounded">
                      conditions d&apos;utilisation pour les créateurs
                    </LienDocument>
                  </span>
                }
              />

              <CaseACocher
                id="case-confidentialite-createur"
                checked={confidentialite}
                onChange={(e) => setConfidentialite(e.target.checked)}
                libelle={
                  <span>
                    J&apos;accepte la{" "}
                    <LienDocument document="confidentialite" className="font-medium underline hover:text-encre/80 focus-visible:rounded">
                      politique de confidentialité
                    </LienDocument>
                  </span>
                }
              />
            </>
          ) : (
            <>
              <CaseACocher
                id="case-conditions-archiveurs"
                checked={conditionsArchiveurs}
                onChange={(e) => setConditionsArchiveurs(e.target.checked)}
                libelle={
                  <span>
                    J&apos;accepte les{" "}
                    <LienDocument document="conditions" onglet="archiveurs" className="font-medium underline hover:text-encre/80 focus-visible:rounded">
                      conditions d&apos;utilisation pour les archiveurs
                    </LienDocument>
                  </span>
                }
              />

              <CaseACocher
                id="case-confidentialite-archiveur"
                checked={confidentialite}
                onChange={(e) => setConfidentialite(e.target.checked)}
                libelle={
                  <span>
                    J&apos;accepte la{" "}
                    <LienDocument document="confidentialite" className="font-medium underline hover:text-encre/80 focus-visible:rounded">
                      politique de confidentialité
                    </LienDocument>
                  </span>
                }
              />

              <CaseACocher
                id="case-garantit-droits"
                checked={garantitDroits}
                onChange={(e) => setGarantitDroits(e.target.checked)}
                libelle="Je garantis détenir les droits des archives que je déposerai"
                aide="Règle éthique : aucune archive ne peut être publiée sans garantie de détention des droits"
              />
            </>
          )}
        </div>

        {erreur && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-erreur/30 bg-surface px-4 py-3 text-petit text-erreur"
          >
            <span>{erreur}</span>
            <button
              type="button"
              onClick={() => setErreur(null)}
              className="font-medium text-encre underline hover:text-encre/80"
            >
              Réessayer
            </button>
          </div>
        )}

        <Bouton
          type="submit"
          variante="primaire"
          taille="moyen"
          disabled={chargement || !conditionsRemplies}
          className="mt-2 w-full"
        >
          {chargement ? "Création du compte en cours…" : "Créer mon compte"}
        </Bouton>

        <p className="text-center text-corps text-secondaire">
          Déjà un compte ?{" "}
          <Link
            href="/connexion"
            className="font-medium text-encre underline hover:text-encre/80 focus-visible:rounded"
          >
            Se connecter
          </Link>
        </p>
      </form>
    </div>
  );
}

/** Forme d'une adresse e-mail (le serveur vérifie aussi, avec EmailStr). */
export function courrielValide(email: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test(email.trim());
}
