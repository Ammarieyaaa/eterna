"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { EtatEcran } from "@/components/EtatEcran";
import { Resultat } from "@/components/Resultat";
import { api, BASE_API } from "@/lib/api";
import {
  dateCourte,
  dateLongue,
  LIBELLES_USAGE,
  type DemandeEducation,
  type Facture,
  type Licence,
} from "@/lib/licences";
import { formaterPrix, type FicheSequence, type ResultatRecherche } from "@/lib/recherche";

type Moi = { nom: string; organisation: string | null };
type Donnees = {
  moi: Moi;
  licences: Licence[];
  demandes: DemandeEducation[];
  factures: Facture[];
  favoris: ResultatRecherche[];
};
type Etat = { etat: "chargement" } | { etat: "pret"; donnees: Donnees } | { etat: "erreur"; message: string };

/** Fiche d'une séquence → carte de liste (composant Resultat). */
export function versResultat(f: FicheSequence): ResultatRecherche {
  return {
    id: f.id,
    titre: f.titre,
    lieu: f.lieu,
    annee: f.annee,
    langue: f.langues[0] ?? null,
    duree_s: f.duree_s,
    phrase: null,
    mots_communs: [],
    prix_des: f.prix_des,
    gratuit_education: f.gratuit_education,
    accord_personnes: f.accord_personnes,
    personnes_filmees: f.personnes_filmees,
    vignette: null,
  };
}

/** B8 · Licences, demandes éducation, factures et favoris du créateur connecté. */
export function PageMonEspaceClient() {
  const [etat, setEtat] = useState<Etat>({ etat: "chargement" });
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let annule = false;
    setEtat({ etat: "chargement" });
    (async () => {
      const [moi, licences, demandes, factures, idsFavoris] = await Promise.all([
        api.lire<Moi>("/comptes/moi"),
        api.lire<Licence[]>("/licences"),
        api.lire<DemandeEducation[]>("/licences/education"),
        api.lire<Facture[]>("/factures"),
        api.lire<string[]>("/favoris"),
      ]);
      // Un favori dont la séquence n'est plus visible (retrait, accord) n'est pas affiché (règles 1 et 10).
      const fiches = await Promise.all(
        idsFavoris.map((id) => api.lire<FicheSequence>(`/sequences/${id}`).catch(() => null)),
      );
      const favoris = fiches.filter((f): f is FicheSequence => f !== null).map(versResultat);
      return { moi, licences, demandes, factures, favoris };
    })()
      .then((donnees) => !annule && setEtat({ etat: "pret", donnees }))
      .catch((e: unknown) => {
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : "Le chargement a échoué." });
      });
    return () => {
      annule = true;
    };
  }, [essai]);

  // « Mes licences » et « Mes demandes » du menu du compte : défiler jusqu'à la bonne section une fois chargée.
  useEffect(() => {
    if (etat.etat !== "pret" || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [etat.etat]);

  return (
    <div className="mx-auto max-w-[1440px] px-6 pt-16 pb-24 lg:px-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 font-semibold">Mon espace</h1>
          {etat.etat === "pret" && (
            <p className="mt-2 text-corps text-secondaire">
              {[etat.donnees.moi.nom, etat.donnees.moi.organisation].filter(Boolean).join(", ")}
            </p>
          )}
        </div>
        <Link
          href="/compte/parametres"
          className="inline-flex h-11 items-center rounded-full border border-bordure-forte px-5 text-corps text-encre hover:bg-surface"
        >
          Paramètres du compte
        </Link>
      </div>

      {etat.etat === "chargement" && (
        <div role="status" aria-label="Chargement de votre espace" className="mt-10 flex flex-col gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 rounded-xl bg-surface" />
          ))}
        </div>
      )}
      {etat.etat === "erreur" && (
        <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} className="mt-10" />
      )}
      {etat.etat === "pret" && <Sections donnees={etat.donnees} />}
    </div>
  );
}

function Sections({ donnees: { licences, demandes, factures, favoris } }: { donnees: Donnees }) {
  const tete = "border-b border-bordure font-narrow text-meta text-secondaire";
  return (
    <>
      <section id="licences" aria-labelledby="titre-licences" className="mt-14 scroll-mt-24">
        <h2 id="titre-licences" className="text-h2 font-semibold">
          Mes licences
        </h2>
        {licences.length === 0 ? (
          <EtatEcran
            etat="vide"
            className="mt-4"
            message="Vous n'avez pas encore de licence. Cherchez une séquence, puis choisissez votre usage."
            action={
              <Link href="/recherche" className="text-petit text-encre underline">
                Chercher une séquence
              </Link>
            }
          />
        ) : (
          <table className="mt-4 w-full text-left">
            <thead>
              <tr className={tete}>
                <th scope="col" className="py-2 pr-4 font-normal">Séquence</th>
                <th scope="col" className="py-2 pr-4 font-normal">Usage</th>
                <th scope="col" className="py-2 pr-4 font-normal">Valable jusqu&apos;au</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Documents</span></th>
              </tr>
            </thead>
            <tbody>
              {licences.map((l) => (
                <tr key={l.id} className="border-b border-bordure">
                  <td className="py-3 pr-4">
                    <Link href={`/sequences/${l.sequence_id}`} className="text-corps font-medium hover:underline">
                      {l.sequence_titre ?? "Séquence"}
                    </Link>
                    {l.archiveur && <p className="font-narrow text-meta text-secondaire">{l.archiveur}</p>}
                  </td>
                  <td className="py-3 pr-4 text-corps">{LIBELLES_USAGE[l.usage] ?? l.usage}</td>
                  <td className="py-3 pr-4 text-corps">
                    {l.statut !== "active" ? (
                      <Badge etat="non-relu">En attente</Badge>
                    ) : l.fin ? (
                      dateLongue(l.fin)
                    ) : (
                      "Sans limite"
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {l.statut === "active" && (
                      <span className="inline-flex flex-wrap justify-end gap-2">
                      <Link
                        href={`/licences/${l.id}/telechargement`}
                        className="inline-flex h-10 items-center rounded-full bg-encre px-4 text-petit font-medium text-inverse hover:opacity-90"
                      >
                        Télécharger la vidéo<span className="sr-only"> : {l.sequence_titre}</span>
                      </Link>
                      <a
                        href={`${BASE_API}/licences/${l.id}/attestation.pdf`}
                        download
                        className="inline-flex h-10 items-center rounded-full border border-bordure-forte px-4 text-petit text-encre hover:bg-surface"
                      >
                        Attestation (PDF)<span className="sr-only"> : {l.sequence_titre}</span>
                      </a>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section id="demandes" aria-labelledby="titre-demandes" className="mt-14 scroll-mt-24">
        <h2 id="titre-demandes" className="text-h2 font-semibold">
          Mes demandes de licence éducation
        </h2>
        {demandes.length === 0 ? (
          <p className="mt-4 text-corps text-secondaire">
            Aucune demande. La licence éducation est gratuite, sur justificatif vérifié par l&apos;équipe Eterna.
          </p>
        ) : (
          <table className="mt-4 w-full text-left">
            <thead>
              <tr className={tete}>
                <th scope="col" className="py-2 pr-4 font-normal">Séquence</th>
                <th scope="col" className="py-2 pr-4 font-normal">Envoyée le</th>
                <th scope="col" className="py-2 pr-4 font-normal">Statut</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Suite</span></th>
              </tr>
            </thead>
            <tbody>
              {demandes.map((d) => (
                <tr key={d.id} className="border-b border-bordure">
                  <td className="py-3 pr-4 text-corps">{d.sequence_titre ?? "Séquence"}</td>
                  <td className="py-3 pr-4 text-corps">{dateCourte(d.cree_le)}</td>
                  <td className="py-3 pr-4">
                    {d.decision === "acceptee" ? (
                      <Badge etat="valide">Acceptée</Badge>
                    ) : d.decision === "refusee" ? (
                      <Badge etat="bloque">Refusée</Badge>
                    ) : (
                      <Badge etat="neutre">En attente</Badge>
                    )}
                  </td>
                  <td className="py-3 text-petit">
                    {d.decision === "refusee" ? (
                      <>
                        {d.motif_refus && <p className="text-secondaire">{d.motif_refus}</p>}
                        <Link href={`/sequences/${d.sequence_id}/licence`} className="text-encre underline">
                          Envoyer un autre justificatif
                        </Link>
                      </>
                    ) : d.decision === "en_attente" ? (
                      <span className="text-secondaire">Vérification par l&apos;équipe Eterna en cours</span>
                    ) : d.licence_id ? (
                      <Link href={`/licences/${d.licence_id}/telechargement`} className="font-medium text-encre underline">
                        Télécharger la vidéo
                      </Link>
                    ) : null}
                    <Link href={`/demandes/${d.id}`} className="ml-3 text-encre underline">
                      Voir ma demande
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section id="factures" aria-labelledby="titre-factures" className="mt-14 scroll-mt-24">
        <h2 id="titre-factures" className="text-h2 font-semibold">
          Mes factures
        </h2>
        {factures.length === 0 ? (
          <p className="mt-4 text-corps text-secondaire">Aucune facture pour l&apos;instant.</p>
        ) : (
          <table className="mt-4 w-full text-left">
            <thead>
              <tr className={tete}>
                <th scope="col" className="py-2 pr-4 font-normal">Numéro</th>
                <th scope="col" className="py-2 pr-4 font-normal">Séquence</th>
                <th scope="col" className="py-2 pr-4 font-normal">Date</th>
                <th scope="col" className="py-2 pr-4 font-normal">Montant</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">Document</span></th>
              </tr>
            </thead>
            <tbody>
              {factures.map((f) => (
                <tr key={f.numero} className="border-b border-bordure">
                  <td className="py-3 pr-4 text-corps">{f.numero}</td>
                  <td className="py-3 pr-4 text-corps">{f.sequence_titre ?? "Séquence"}</td>
                  <td className="py-3 pr-4 text-corps">{dateCourte(f.emise_le)}</td>
                  <td className="py-3 pr-4 text-corps">{formaterPrix(f.montant_millimes)}</td>
                  <td className="py-3 text-right">
                    <a href={`${BASE_API}/licences/${f.licence_id}/facture.pdf`} download className="text-petit text-encre underline">
                      PDF<span className="sr-only"> : facture {f.numero}</span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-3 text-petit text-secondaire">Paiements simulés pour la démo : aucune somme n&apos;a été prélevée.</p>
      </section>

      <section id="favoris" aria-labelledby="titre-favoris" className="mt-14 scroll-mt-24">
        <h2 id="titre-favoris" className="text-h2 font-semibold">
          Mes favoris
        </h2>
        {favoris.length === 0 ? (
          <p className="mt-4 text-corps text-secondaire">
            Aucun favori. Le marque-page d&apos;une séquence l&apos;ajoute ici.
          </p>
        ) : (
          <div className="mt-2">
            {favoris.map((r) => (
              <Resultat key={r.id} resultat={r} connecte favori retour="/mon-espace" />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
