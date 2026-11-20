"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/Badge";
import { ApercuCreateur } from "./ApercuCreateur";
import { classesBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { Resultat } from "@/components/Resultat";
import { api, BASE_API } from "@/lib/api";
import { cx } from "@/lib/classes";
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
  const ongletAdresse = useSearchParams().get("onglet");
  // La rubrique vient de l'adresse (menu de gauche, menu du compte) ; sans `?onglet=`, le
  // tableau de bord. Anciens liens en #licences, #demandes… : compris aussi.
  const [actif, setActif] = useState<Rubrique>(() => versRubrique(ongletAdresse));
  useEffect(() => {
    setActif(versRubrique(ongletAdresse ?? window.location.hash.slice(1)));
  }, [ongletAdresse]);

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

  return (
    <div className="pb-16">
      {etat.etat === "chargement" && (
        <div role="status" aria-label="Chargement de votre espace" className="mx-auto flex max-w-[1100px] flex-col gap-6">
          <div className="h-12 w-72 rounded-lg bg-surface" />
          <div className="h-40 rounded-xl bg-surface" />
          <div className="h-80 rounded-xl bg-surface" />
        </div>
      )}
      {etat.etat === "erreur" && (
        <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} className="mx-auto max-w-[1100px]" />
      )}
      {etat.etat === "pret" &&
        (actif === "tableau" ? (
          <ApercuCreateur
            nom={etat.donnees.moi.nom}
            licences={etat.donnees.licences}
            demandes={etat.donnees.demandes}
            favoris={etat.donnees.favoris.length}
          />
        ) : (
          <div className="mx-auto max-w-[1100px]">
            <Sections donnees={etat.donnees} actif={actif} />
          </div>
        ))}
    </div>
  );
}

const RUBRIQUES = ["licences", "demandes", "factures", "favoris"] as const;
type IdOnglet = (typeof RUBRIQUES)[number];
type Rubrique = "tableau" | IdOnglet;

function versRubrique(valeur: string | null | undefined): Rubrique {
  return RUBRIQUES.find((r) => r === valeur) ?? "tableau";
}

/** Panneau d'une rubrique : un titre, une phrase d'aide, puis son contenu sur une surface à part. */
function Panneau({
  id,
  titre,
  aide,
  children,
}: {
  id: string;
  titre: string;
  aide: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`titre-${id}`} className="flex flex-col gap-6">
      <div>
        <h1 id={`titre-${id}`} className="text-h1 font-semibold">
          {titre}
        </h1>
        <p className="mt-1 text-corps text-secondaire">{aide}</p>
      </div>
      <div className="rounded-xl bg-surface p-6">{children}</div>
    </section>
  );
}

function Sections({ donnees: { licences, demandes, factures, favoris }, actif }: { donnees: Donnees; actif: IdOnglet }) {
  const tete = "border-b border-bordure font-narrow text-meta text-secondaire";
  return (
    <>
      {actif === "licences" && (
        <Panneau id="licences" titre="Mes licences" aide="Les séquences que vous pouvez utiliser, avec leur vidéo et leur attestation.">
        {licences.length === 0 ? (
          <EtatEcran
            etat="vide"
            message="Vous n'avez pas encore de licence. Cherchez une séquence, puis choisissez votre usage."
            action={
              <Link href="/recherche" className="text-petit text-encre underline">
                Chercher une séquence
              </Link>
            }
          />
        ) : (
          <table className="w-full text-left">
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
                    {l.statut === "expiree" ? (
                      <span className="flex flex-col items-start gap-1">
                        <Badge etat="bloque">Expirée</Badge>
                        {l.fin && <span className="text-petit text-secondaire">le {dateLongue(l.fin)}</span>}
                      </span>
                    ) : l.statut !== "active" ? (
                      <Badge etat="non-relu">En attente</Badge>
                    ) : l.fin ? (
                      <span className="flex flex-col items-start gap-1">
                        {dateLongue(l.fin)}
                        {l.renouvelable && <Badge etat="non-relu">Expire bientôt</Badge>}
                      </span>
                    ) : (
                      "Sans limite"
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {l.renouvelable && (
                      <Link
                        href={`/sequences/${l.sequence_id}/licence?usage=education`}
                        className={cx(classesBouton("secondaire", "petit"), "mb-2")}
                      >
                        Renouveler<span className="sr-only"> la licence éducation : {l.sequence_titre}</span>
                      </Link>
                    )}
                    {l.statut === "active" && (
                      <span className="inline-flex flex-wrap justify-end gap-2">
                      {/* Comme dans l'espace archiveur : actions discrètes, la vidéo en bouton bordé, l'attestation en lien. */}
                      <Link
                        href={`/licences/${l.id}/telechargement`}
                        className={classesBouton("secondaire", "petit")}
                      >
                        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        Télécharger la vidéo<span className="sr-only"> : {l.sequence_titre}</span>
                      </Link>
                      <a
                        href={`${BASE_API}/licences/${l.id}/attestation.pdf`}
                        download
                        className="inline-flex h-10 items-center gap-1.5 rounded-sm px-2 text-petit font-medium text-encre underline underline-offset-4 hover:no-underline"
                      >
                        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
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
      </Panneau>
      )}

      {actif === "demandes" && (
        <Panneau id="demandes" titre="Mes demandes de licence éducation" aide="La licence éducation est gratuite, valable un an, sur justificatif vérifié par l'équipe Eterna. Elle se renouvelle par une nouvelle demande.">
        {demandes.length === 0 ? (
          <p className="text-corps text-secondaire">Aucune demande pour l&apos;instant.</p>
        ) : (
          <table className="w-full text-left">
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
                      <Link href={`/licences/${d.licence_id}/telechargement`} className={classesBouton("secondaire", "petit")}>
                        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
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
      </Panneau>
      )}

      {actif === "factures" && (
        <Panneau id="factures" titre="Mes factures" aide="Une facture par licence payante. Paiements simulés pour la démo : aucune somme n'a été prélevée.">
        {factures.length === 0 ? (
          <p className="text-corps text-secondaire">Aucune facture pour l&apos;instant.</p>
        ) : (
          <table className="w-full text-left">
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
      </Panneau>
      )}

      {actif === "favoris" && (
        <Panneau id="favoris" titre="Mes favoris" aide="Les séquences gardées avec le marque-page, pour y revenir plus tard.">
        {favoris.length === 0 ? (
          <p className="text-corps text-secondaire">Aucun favori. Le marque-page d&apos;une séquence l&apos;ajoute ici.</p>
        ) : (
          <div>
            {favoris.map((r) => (
              <Resultat key={r.id} resultat={r} connecte favori retour="/mon-espace" />
            ))}
          </div>
        )}
      </Panneau>
      )}
    </>
  );
}
