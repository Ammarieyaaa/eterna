"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PageInscriptionClient, type InscriptionGoogle } from "../PageInscriptionClient";

type Etat = { etat: "chargement" } | { etat: "expire" } | { etat: "pret"; google: InscriptionGoogle };

/** Lit l'adresse et le nom venus de Google (lien valable 15 minutes), puis le formulaire. */
export function PageInscriptionGoogleClient() {
  const jeton = useSearchParams().get("jeton") ?? "";
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });

  useEffect(() => {
    if (!jeton) {
      setEtat({ etat: "expire" });
      return;
    }
    api
      .lire<{ email: string; nom: string }>(`/comptes/google/inscription/${encodeURIComponent(jeton)}`)
      .then((d) => setEtat({ etat: "pret", google: { jeton, email: d.email, nom: d.nom } }))
      .catch(() => setEtat({ etat: "expire" }));
  }, [jeton]);

  if (etat.etat === "pret") return <PageInscriptionClient google={etat.google} />;
  return (
    <div className="mx-auto w-full max-w-[520px] px-6 py-12 sm:py-16">
      <h1 className="text-h1 font-semibold text-encre">Compléter votre inscription</h1>
      {etat.etat === "chargement" ? (
        <p role="status" className="mt-4 text-corps text-secondaire">
          Chargement…
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <p role="alert" className="text-corps text-encre">
            Ce lien a expiré. Recommencez avec « Continuer avec Google ».
          </p>
          <Link href="/inscription" className="text-corps font-medium text-encre underline">
            Revenir à l&apos;inscription
          </Link>
        </div>
      )}
    </div>
  );
}
