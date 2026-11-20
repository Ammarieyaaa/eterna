"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EtatEcran } from "@/components/EtatEcran";
import { LienBouton } from "@/components/Bouton";
import { api, ErreurApi } from "@/lib/api";

type Etat =
  | { etat: "verification" }
  | { etat: "en_cours" }
  | { etat: "echec"; message: string };

type Props = {
  licenceId: string;
  issue: "succes" | "echec";
  paymentIdAdresse: string | null;
  connecte: boolean;
};

/**
 * Retour de Flouci. On ne croit jamais l'adresse de retour : l'API demande à Flouci si le
 * paiement est confirmé (`verify_payment`) avant d'activer la licence.
 */
export function PageRetourFlouciClient({ licenceId, issue, paymentIdAdresse, connecte }: Props) {
  const router = useRouter();
  const [etat, setEtat] = useState<Etat>({ etat: "verification" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (!connecte) {
      router.push(`/connexion?suite=${encodeURIComponent(`/paiement/${licenceId}`)}`);
      return;
    }
    let paymentId = paymentIdAdresse;
    try {
      paymentId = paymentId ?? sessionStorage.getItem(`eterna:flouci:${licenceId}`);
    } catch {
      // Stockage indisponible : on garde l'identifiant de l'adresse s'il y en a un.
    }
    if (!paymentId) {
      setEtat({
        etat: "echec",
        message:
          issue === "echec"
            ? "Le paiement Flouci n'a pas abouti. Aucun montant n'a été débité."
            : "Le paiement Flouci n'a pas pu être retrouvé. Si vous avez été débité, écrivez-nous.",
      });
      return;
    }
    let annule = false;
    setEtat({ etat: "verification" });
    api
      .creer(`/licences/${licenceId}/paiement/flouci/confirmation`, { payment_id: paymentId })
      .then(() => {
        if (annule) return;
        try {
          sessionStorage.removeItem(`eterna:flouci:${licenceId}`);
        } catch {
          // Rien à nettoyer.
        }
        router.replace(`/licences/${licenceId}/confirmation`);
      })
      .catch((e: unknown) => {
        if (annule) return;
        if (e instanceof ErreurApi && e.statut === 409 && /en cours/.test(e.message)) {
          setEtat({ etat: "en_cours" });
          return;
        }
        setEtat({
          etat: "echec",
          message:
            e instanceof ErreurApi && e.statut === 402
              ? e.message
              : e instanceof Error
                ? e.message
                : "La confirmation du paiement a échoué.",
        });
      });
    return () => {
      annule = true;
    };
    // `router` est stable dans Next.js : il ne doit pas relancer la confirmation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [licenceId, issue, paymentIdAdresse, connecte, essai]);

  return (
    <div className="mx-auto w-full max-w-[640px] px-6 pt-16 pb-24">
      <h1 className="text-h1 font-semibold">Paiement Flouci</h1>
      {etat.etat === "verification" && (
        <p role="status" aria-live="polite" className="mt-6 text-corps text-secondaire">
          Confirmation du paiement auprès de Flouci…
        </p>
      )}
      {etat.etat === "en_cours" && (
        <EtatEcran
          etat="erreur"
          message="Flouci n'a pas encore confirmé le paiement. Patientez quelques secondes."
          reessayer={() => setEssai((n) => n + 1)}
          className="mt-6"
        />
      )}
      {etat.etat === "echec" && (
        <div className="mt-6 flex flex-col items-start gap-4">
          <p role="alert" className="text-corps text-encre">
            {etat.message}
          </p>
          <LienBouton href={`/paiement/${licenceId}`}>Revenir au paiement</LienBouton>
        </div>
      )}
    </div>
  );
}
