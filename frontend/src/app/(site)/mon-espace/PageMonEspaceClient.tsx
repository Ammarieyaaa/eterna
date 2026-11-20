"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  const parametres = useSearchParams();
  const router = useRouter();
  const ongletAdresse = parametres.get("onglet");
  const [actif, setActif] = useState<IdOnglet>(() => versOnglet(ongletAdresse));

  // Menu du compte (« Mes licences », « Mes factures »…) alors qu'on est déjà ici : suivre l'adresse.
  // Anciens liens en #licences, #demandes… : compris aussi.
  useEffect(() => {
    setActif(versOnglet(ongletAdresse ?? window.location.hash.slice(1)));
  }, [ongletAdresse]);

  function changerOnglet(id: IdOnglet) {
    setActif(id);
    router.replace(`/mon-espace?onglet=${id}`, { scroll: false });
  }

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
    <div className="pb-24">
      {/* Bandeau : qui je suis et mes réglages ; puis la vue d'ensemble (écran) ; puis les onglets. */}
      <div className="bg-surface">
        <div className="mx-auto max-w-[1440px] px-6 py-10 lg:px-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-h1 font-semibold">Mon espace</h1>
              <p className="mt-2 min-h-6 text-corps text-secondaire">
                {etat.etat === "pret" &&
                  [etat.donnees.moi.nom, etat.donnees.moi.organisation].filter(Boolean).join(", ")}
              </p>
            </div>
            <Link href="/compte/parametres" className={classesBouton("secondaire", "petit")}>
              Paramètres du compte
            </Link>
          </div>
        </div>
      </div>

      {etat.etat === "pret" && <ApercuCreateur licences={etat.donnees.licences} demandes={etat.donnees.demandes} />}

      <div className="border-b border-bordure bg-surface">
        <div className="mx-auto max-w-[1440px] px-6 pt-0.5 lg:px-16">
          <OngletsEspace actif={actif} changer={changerOnglet} compteurs={etat.etat === "pret" ? compteurs(etat.donnees) : undefined} />
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] px-6 pt-10 lg:px-16">
        {etat.etat === "chargement" && (
          <div role="status" aria-label="Chargement de votre espace" className="h-64 rounded-2xl bg-surface" />
        )}
        {etat.etat === "erreur" && (
          <EtatEcran etat="erreur" message={etat.message} reessayer={() => setEssai((n) => n + 1)} />
        )}
        {etat.etat === "pret" && (
          <div id={`panneau-${actif}`} role="tabpanel" aria-labelledby={`onglet-${actif}`}>
            <Sections donnees={etat.donnees} actif={actif} />
          </div>
        )}
      </div>
    </div>
  );
}

const ONGLETS = [
  { id: "licences", libelle: "Licences" },
  { id: "demandes", libelle: "Demandes éducation" },
  { id: "factures", libelle: "Factures" },
  { id: "favoris", libelle: "Favoris" },
] as const;
type IdOnglet = (typeof ONGLETS)[number]["id"];

function versOnglet(valeur: string | null | undefined): IdOnglet {
  return ONGLETS.find((o) => o.id === valeur)?.id ?? "licences";
}

function compteurs(d: Donnees): Record<IdOnglet, number> {
  return { licences: d.licences.length, demandes: d.demandes.length, factures: d.factures.length, favoris: d.favoris.length };
}

/** Onglets accessibles (flèches gauche/droite) ; le trait accent marque l'onglet ouvert. */
function OngletsEspace({
  actif,
  changer,
  compteurs,
}: {
  actif: IdOnglet;
  changer: (id: IdOnglet) => void;
  compteurs?: Record<IdOnglet, number>;
}) {
  function auClavier(e: KeyboardEvent, index: number) {
    const cible = { ArrowRight: (index + 1) % ONGLETS.length, ArrowLeft: (index - 1 + ONGLETS.length) % ONGLETS.length }[e.key];
    if (cible === undefined) return;
    e.preventDefault();
    changer(ONGLETS[cible]!.id);
    document.getElementById(`onglet-${ONGLETS[cible]!.id}`)?.focus();
  }
  return (
    // Défile à l'horizontale sur petit écran, sans barre visible ; overflow-y caché : le
    // soulignement (-mb-px) dépasse d'1 px et faisait apparaître une mini-barre verticale.
    <div
      role="tablist"
      aria-label="Mon espace"
      className="mt-8 flex gap-8 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {ONGLETS.map((o, i) => {
        const selectionne = o.id === actif;
        return (
          <button
            key={o.id}
            id={`onglet-${o.id}`}
            role="tab"
            type="button"
            aria-selected={selectionne}
            aria-controls={`panneau-${o.id}`}
            tabIndex={selectionne ? 0 : -1}
            onClick={() => changer(o.id)}
            onKeyDown={(e) => auClavier(e, i)}
            className={cx(
              "-mb-px flex shrink-0 items-center gap-2 border-b-2 pt-1 pb-4 text-corps whitespace-nowrap transition-colors",
              selectionne ? "border-accent font-medium text-encre" : "border-transparent text-secondaire hover:text-encre",
            )}
          >
            {o.libelle}
            {compteurs && (
              <span className={cx("rounded-full px-2 py-0.5 text-legende", selectionne ? "bg-encre text-inverse" : "bg-sureleve text-secondaire")}>
                {compteurs[o.id]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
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
    <section aria-labelledby={`titre-${id}`} className="rounded-2xl border border-bordure bg-surface p-6 sm:p-8">
      <h2 id={`titre-${id}`} className="text-h2 font-semibold">
        {titre}
      </h2>
      <p className="mt-1 text-corps text-secondaire">{aide}</p>
      <div className="mt-6">{children}</div>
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
                      {/* Téléchargements en rouge : la vidéo en bouton plein, l'attestation en lien. */}
                      <Link
                        href={`/licences/${l.id}/telechargement`}
                        className={classesBouton("primaire", "petit")}
                      >
                        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        Télécharger la vidéo<span className="sr-only"> : {l.sequence_titre}</span>
                      </Link>
                      <a
                        href={`${BASE_API}/licences/${l.id}/attestation.pdf`}
                        download
                        className="inline-flex h-10 items-center gap-1.5 rounded-sm px-2 text-petit font-medium text-accent underline underline-offset-4 hover:no-underline"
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
                      <Link href={`/licences/${d.licence_id}/telechargement`} className={classesBouton("primaire", "petit")}>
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
