"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from "react";
import { Bouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { api, ErreurApi } from "@/lib/api";

const LONGUEUR = 6;

type Envoi = {
  expire_dans_s: number;
  telephone_fin: string | null;
  mode_demo: boolean;
  envoye_a?: string | null;
  code: string | null;
};

function vide(): string[] {
  return Array.from({ length: LONGUEUR }, () => "");
}

/** A4 · Six cases, « Valider », « Renvoyer le code ». Le code part dès l'ouverture de la page. */
export function PageCodeEquipeClient({ suite }: { suite: string }) {
  const router = useRouter();
  const cases = useRef<(HTMLInputElement | null)[]>([]);
  const [chiffres, setChiffres] = useState<string[]>(vide);
  const [envoi, setEnvoi] = useState<Envoi | null>(null);
  const [erreurEnvoi, setErreurEnvoi] = useState<string | null>(null);
  const [envoiEnCours, setEnvoiEnCours] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [bloque, setBloque] = useState(false);
  const [validation, setValidation] = useState(false);
  const [renvoye, setRenvoye] = useState(false);

  const envoyer = useCallback(async (renvoi: boolean) => {
    setEnvoiEnCours(true);
    setErreurEnvoi(null);
    setErreur(null);
    try {
      const reponse = await api.creer<Envoi>("/comptes/code");
      setEnvoi(reponse);
      setBloque(false);
      setRenvoye(renvoi);
      // Mode démo sans e-mail : rien n'est envoyé, le code simulé est déjà dans les cases.
      setChiffres(reponse.mode_demo && reponse.code ? reponse.code.split("") : vide());
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 401) {
        router.replace(`/connexion?suite=${encodeURIComponent(`/equipe/code?suite=${suite}`)}`);
        return;
      }
      setErreurEnvoi(e instanceof Error ? e.message : "Le code n'a pas pu être envoyé.");
    } finally {
      setEnvoiEnCours(false);
    }
  }, [router, suite]);

  // Un seul envoi à l'ouverture, même si la page est rendue de nouveau.
  const envoiInitial = useRef(false);
  useEffect(() => {
    if (envoiInitial.current) return;
    envoiInitial.current = true;
    void envoyer(false);
  }, [envoyer]);

  useEffect(() => {
    if (envoi && !envoiEnCours) cases.current[0]?.focus();
  }, [envoi, envoiEnCours]);

  function remplir(depuis: number, texte: string) {
    const nouveaux = texte.replace(/\D/g, "").slice(0, LONGUEUR - depuis).split("");
    if (nouveaux.length === 0) return;
    setChiffres((avant) => {
      const suivant = [...avant];
      nouveaux.forEach((c, i) => (suivant[depuis + i] = c));
      return suivant;
    });
    setErreur(null);
    cases.current[Math.min(depuis + nouveaux.length, LONGUEUR - 1)]?.focus();
  }

  function changer(index: number, valeur: string) {
    if (valeur === "") {
      setChiffres((avant) => avant.map((c, i) => (i === index ? "" : c)));
      return;
    }
    // La saisie automatique du code reçu (e-mail) arrive d'un coup dans une case.
    remplir(index, valeur.length > 1 ? valeur : valeur.slice(-1));
  }

  function touche(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !chiffres[index] && index > 0) {
      e.preventDefault();
      setChiffres((avant) => avant.map((c, i) => (i === index - 1 ? "" : c)));
      cases.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      cases.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < LONGUEUR - 1) {
      e.preventDefault();
      cases.current[index + 1]?.focus();
    }
  }

  function coller(index: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    remplir(index, e.clipboardData.getData("text"));
  }

  const code = chiffres.join("");
  const complet = /^\d{6}$/.test(code);

  async function valider(e: FormEvent) {
    e.preventDefault();
    if (!complet || bloque) {
      if (!bloque) setErreur("Entrez les 6 chiffres du code.");
      return;
    }
    setValidation(true);
    setErreur(null);
    try {
      await api.creer("/comptes/code/verification", { code });
      router.replace(suite);
      router.refresh();
    } catch (e) {
      if (e instanceof ErreurApi && e.statut === 429) setBloque(true);
      setErreur(e instanceof Error ? e.message : "Le code n'a pas pu être vérifié.");
      setChiffres(vide());
      cases.current[0]?.focus();
      setValidation(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[468px] px-6 pb-16 pt-12 sm:pt-[112px]">
      <h1 className="text-h1 font-semibold text-encre">Code de sécurité</h1>
      <p className="mt-5 text-corps text-secondaire">
        Ce compte fait partie de l’équipe Eterna. Entrez le code envoyé par e-mail
        {envoi?.envoye_a ? ` à ${envoi.envoye_a}` : ""}.
      </p>

      {envoiEnCours && !envoi ? (
        <div role="status" aria-live="polite" className="mt-6">
          <span className="sr-only">Envoi du code…</span>
          <div className="flex gap-2.5" aria-hidden="true">
            {vide().map((_, i) => (
              <div key={i} className="h-16 w-14 animate-pulse rounded-lg bg-surface" />
            ))}
          </div>
          <div className="mt-[18px] h-12 w-full animate-pulse rounded-full bg-sureleve" aria-hidden="true" />
        </div>
      ) : erreurEnvoi && !envoi ? (
        <EtatEcran etat="erreur" message={erreurEnvoi} reessayer={() => void envoyer(false)} className="mt-6" />
      ) : (
        <form onSubmit={valider} noValidate className="mt-6">
          {envoi?.mode_demo && (
            <p className="mb-4 rounded-lg bg-surface px-4 py-3 text-petit text-secondaire">
              Mode démo : code simulé, aucun e-mail envoyé.
            </p>
          )}
          <fieldset>
            <legend className="sr-only">Code de sécurité à 6 chiffres</legend>
            <div className="flex gap-2.5">
              {chiffres.map((chiffre, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    cases.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  aria-label={`Chiffre ${i + 1} sur ${LONGUEUR}`}
                  aria-invalid={erreur ? true : undefined}
                  aria-describedby={erreur ? "code-erreur" : undefined}
                  maxLength={i === 0 ? LONGUEUR : 1}
                  value={chiffre}
                  disabled={validation || bloque}
                  onChange={(e) => changer(i, e.target.value)}
                  onKeyDown={(e) => touche(i, e)}
                  onPaste={(e) => coller(i, e)}
                  onFocus={(e) => e.target.select()}
                  className="h-16 w-14 rounded-lg border border-bordure-forte bg-fond text-center text-[1.625rem] font-medium text-encre outline-none transition-colors focus-visible:border-encre focus-visible:ring-2 focus-visible:ring-encre/30 aria-[invalid=true]:border-erreur disabled:bg-surface"
                />
              ))}
            </div>
          </fieldset>

          {erreur && (
            <p id="code-erreur" role="alert" className="mt-3 text-petit text-erreur">
              {erreur}
            </p>
          )}

          <Bouton type="submit" className="mt-[18px] w-full" disabled={validation || bloque}>
            {validation ? "Vérification…" : "Valider"}
          </Bouton>

          <div className="mt-7 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => void envoyer(true)}
              disabled={envoiEnCours}
              className="self-start rounded text-petit font-medium text-secondaire underline underline-offset-2 hover:text-encre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre disabled:cursor-wait"
            >
              {envoiEnCours ? "Envoi…" : "Renvoyer le code"}
            </button>
            <p aria-live="polite" className="text-petit text-secondaire">
              {renvoye && !envoiEnCours ? "Un nouveau code a été envoyé." : erreurEnvoi ?? ""}
            </p>
          </div>
        </form>
      )}

      <p className="mt-4 text-petit text-secondaire">
        Accès réservé à l’équipe Eterna. Chaque connexion est inscrite au journal.
      </p>
    </div>
  );
}
