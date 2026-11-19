"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ } from "@/components/Champ";
import { api, ErreurApi } from "@/lib/api";
import { suiteInterne } from "@/lib/redirection";
import type { Role } from "@/lib/utilisateur";

type ReponseConnexion = {
  id: string;
  email: string;
  nom: string;
  role: Role;
  organisation?: string | null;
  telephone?: string | null;
  code_requis?: boolean;
};

export function PageConnexionClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [resterConnecte, setResterConnecte] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [aideEquipe, setAideEquipe] = useState(false);

  async function gererSoumission(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    setChargement(true);

    try {
      const utilisateur = await api.creer<ReponseConnexion>(
        "/comptes/connexion",
        {
          email,
          mot_de_passe: motDePasse,
          rester_connecte: resterConnecte,
        },
      );

      // Redirection selon le rôle et le paramètre ?suite=
      const suite = suiteInterne(searchParams.get("suite"));
      let destination: string;

      if (suite) {
        destination = suite;
      } else if (utilisateur.role === "archiveur") {
        destination = "/archiveur";
      } else if (utilisateur.role === "admin") {
        destination = "/admin";
      } else {
        destination = "/";
      }

      // Équipe Eterna : le code de sécurité d'abord (A4), puis la page demandée.
      if (utilisateur.code_requis) {
        destination = `/equipe/code?suite=${encodeURIComponent(destination)}`;
      }

      router.push(destination);
      router.refresh();
    } catch (err) {
      if (err instanceof ErreurApi) {
        if (err.statut === 429) {
          setErreur("Trop d'essais. Réessayez dans une minute.");
        } else if (err.statut === 401) {
          setErreur("E-mail ou mot de passe incorrect.");
        } else {
          setErreur(
            err.message ?? "Une erreur est survenue lors de la connexion.",
          );
        }
      } else {
        setErreur("Impossible de joindre Eterna. Vérifiez votre connexion.");
      }
    } finally {
      setChargement(false);
    }
  }

  // « Accès équipe Eterna » : explique le code de sécurité (A4) sans préremplir d'adresse.
  function preRemplirEquipe() {
    setAideEquipe(true);
    document.getElementById("connexion-email")?.focus();
  }

  return (
    <div className="mx-auto w-full max-w-[480px] px-6 py-12 sm:py-16">
      <div className="flex flex-col gap-2">
        <h1 className="text-h1 font-semibold text-encre">Connexion</h1>
        <p className="text-corps text-secondaire">
          Pour chercher, acheter ou déposer des archives.
        </p>
      </div>

      {/* Connexions OAuth externes (Bientôt) */}
      <div className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="relative flex h-12 w-full cursor-not-allowed items-center justify-between rounded-lg border border-bordure-forte bg-surface px-4 text-corps text-secondaire transition-colors"
        >
          <div className="flex items-center gap-3">
            <svg
              className="size-5 shrink-0"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span className="font-medium">Continuer avec Google</span>
          </div>
          <span className="rounded-full bg-sureleve px-2.5 py-0.5 text-petit text-secondaire">
            Bientôt
          </span>
        </button>

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="relative flex h-12 w-full cursor-not-allowed items-center justify-between rounded-lg border border-bordure-forte bg-surface px-4 text-corps text-secondaire transition-colors"
        >
          <div className="flex items-center gap-3">
            <svg
              className="size-5 shrink-0"
              viewBox="0 0 23 23"
              aria-hidden="true"
            >
              <path fill="#f35325" d="M1 1h10v10H1z" />
              <path fill="#81bc06" d="M12 1h10v10H12z" />
              <path fill="#05a6f0" d="M1 12h10v10H1z" />
              <path fill="#ffba08" d="M12 12h10v10H12z" />
            </svg>
            <span className="font-medium">Continuer avec Microsoft</span>
          </div>
          <span className="rounded-full bg-sureleve px-2.5 py-0.5 text-petit text-secondaire">
            Bientôt
          </span>
        </button>
      </div>

      {/* Séparateur « ou » */}
      <div className="relative my-6 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-bordure" />
        </div>
        <span className="relative bg-fond px-3 text-petit text-secondaire">
          ou
        </span>
      </div>

      {/* Formulaire de connexion */}
      <form onSubmit={gererSoumission} className="flex flex-col gap-5">
        <Champ
          libelle="E-mail"
          type="email"
          id="connexion-email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nom@exemple.com"
        />

        <div className="flex flex-col gap-2">
          <Champ
            libelle="Mot de passe"
            type="password"
            id="connexion-mot-de-passe"
            name="mot_de_passe"
            autoComplete="current-password"
            required
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
          />

          <div className="mt-1 flex items-center justify-between gap-2">
            <CaseACocher
              libelle="Rester connecté"
              id="connexion-rester-connecte"
              checked={resterConnecte}
              onChange={(e) => setResterConnecte(e.target.checked)}
            />
            <Link
              href="/mot-de-passe-oublie"
              className="text-petit text-secondaire underline hover:text-encre focus-visible:rounded"
            >
              Mot de passe oublié ?
            </Link>
          </div>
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
          disabled={chargement}
          className="mt-2 w-full"
        >
          {chargement ? "Connexion en cours…" : "Se connecter"}
        </Bouton>

        <p className="text-center text-corps text-secondaire">
          Pas encore de compte ?{" "}
          <Link
            href="/inscription"
            className="font-medium text-encre underline hover:text-encre/80 focus-visible:rounded"
          >
            Créer un compte
          </Link>
        </p>

        <div className="mt-2 text-center">
          <button
            type="button"
            onClick={preRemplirEquipe}
            className="text-petit text-secondaire underline hover:text-encre focus-visible:rounded"
          >
            Accès équipe Eterna
          </button>
          {aideEquipe && (
            <p role="status" className="mt-2 text-petit text-secondaire">
              Connectez-vous avec l&apos;adresse de votre compte d&apos;équipe : un code de sécurité vous sera ensuite
              demandé.
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
