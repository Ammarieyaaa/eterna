"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/Badge";
import { ApercuCreateur } from "./ApercuCreateur";
import { classesBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { Resultat } from "@/components/Resultat";
import { api, BASE_API } from "@/lib/api";
import { cx } from "@/lib/classes";
import { useFormats } from "@/lib/formats";
import { usageConnu, useTextesLicence, type DemandeEducation, type Facture, type Licence } from "@/lib/licences";
import type { FicheSequence, ResultatRecherche } from "@/lib/recherche";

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
  const t = useTranslations("mon_espace");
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
        if (!annule) setEtat({ etat: "erreur", message: e instanceof Error ? e.message : t("erreur_chargement") });
      });
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` ne change pas pendant le chargement
  }, [essai]);

  return (
    <div className="pb-16">
      {etat.etat === "chargement" && (
        <div role="status" aria-label={t("chargement")} className="mx-auto flex max-w-[1100px] flex-col gap-6">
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
  const t = useTranslations("mon_espace");
  const f = useFormats();
  const tl = useTextesLicence();
  const nomUsage = (u: string) => {
    const connu = usageConnu(u);
    return connu ? tl.libelle(connu) : u;
  };
  const tete = "border-b border-bordure font-narrow text-meta text-secondaire";
  return (
    <>
      {actif === "licences" && (
        <Panneau id="licences" titre={t("licences.titre")} aide={t("licences.aide")}>
        {licences.length === 0 ? (
          <EtatEcran
            etat="vide"
            message={t("licences.vide")}
            action={
              <Link href="/recherche" className="text-petit text-encre underline">
                {t("licences.chercher")}
              </Link>
            }
          />
        ) : (
          <table className="w-full text-start">
            <thead>
              <tr className={tete}>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.sequence")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.usage")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.valable")}</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">{t("colonnes.documents")}</span></th>
              </tr>
            </thead>
            <tbody>
              {licences.map((l) => (
                <tr key={l.id} className="border-b border-bordure">
                  <td className="py-3 pe-4">
                    <Link href={`/sequences/${l.sequence_id}`} className="text-corps font-medium hover:underline">
                      {l.sequence_titre ?? t("sans_titre")}
                    </Link>
                    {l.archiveur && <p className="font-narrow text-meta text-secondaire">{l.archiveur}</p>}
                  </td>
                  <td className="py-3 pe-4 text-corps">{nomUsage(l.usage)}</td>
                  <td className="py-3 pe-4 text-corps">
                    {l.statut === "expiree" ? (
                      <span className="flex flex-col items-start gap-1">
                        <Badge etat="bloque">{t("licences.expiree")}</Badge>
                        {l.fin && <span className="text-petit text-secondaire">{t("licences.le", { date: f.dateLongue(l.fin) })}</span>}
                      </span>
                    ) : l.statut !== "active" ? (
                      <Badge etat="non-relu">{t("en_attente")}</Badge>
                    ) : l.fin ? (
                      <span className="flex flex-col items-start gap-1">
                        {f.dateLongue(l.fin)}
                        {l.renouvelable && <Badge etat="non-relu">{t("licences.expire_bientot")}</Badge>}
                      </span>
                    ) : (
                      t("licences.sans_limite")
                    )}
                  </td>
                  <td className="py-3 text-end">
                    {l.renouvelable && (
                      <Link
                        href={`/sequences/${l.sequence_id}/licence?usage=education`}
                        className={cx(classesBouton("secondaire", "petit"), "mb-2")}
                      >
                        {t("licences.renouveler")}
                        <span className="sr-only">{t("licences.renouveler_sr", { titre: l.sequence_titre ?? "" })}</span>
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
                        {t("telecharger")}
                        <span className="sr-only">{t("pour_sr", { titre: l.sequence_titre ?? "" })}</span>
                      </Link>
                      <a
                        href={`${BASE_API}/licences/${l.id}/attestation.pdf`}
                        download
                        className="inline-flex h-10 items-center gap-1.5 rounded-sm px-2 text-petit font-medium text-encre underline underline-offset-4 hover:no-underline"
                      >
                        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {t("licences.attestation")}
                        <span className="sr-only">{t("pour_sr", { titre: l.sequence_titre ?? "" })}</span>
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
        <Panneau id="demandes" titre={t("demandes.titre")} aide={t("demandes.aide")}>
        {demandes.length === 0 ? (
          <p className="text-corps text-secondaire">{t("demandes.vide")}</p>
        ) : (
          <table className="w-full text-start">
            <thead>
              <tr className={tete}>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.sequence")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.envoyee")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.statut")}</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">{t("colonnes.suite")}</span></th>
              </tr>
            </thead>
            <tbody>
              {demandes.map((d) => (
                <tr key={d.id} className="border-b border-bordure">
                  <td className="py-3 pe-4 text-corps">{d.sequence_titre ?? t("sans_titre")}</td>
                  <td className="py-3 pe-4 text-corps">{f.dateCourte(d.cree_le)}</td>
                  <td className="py-3 pe-4">
                    {d.decision === "acceptee" ? (
                      <Badge etat="valide">{t("demandes.acceptee")}</Badge>
                    ) : d.decision === "refusee" ? (
                      <Badge etat="bloque">{t("demandes.refusee")}</Badge>
                    ) : (
                      <Badge etat="neutre">{t("en_attente")}</Badge>
                    )}
                  </td>
                  <td className="py-3 text-petit">
                    {d.decision === "refusee" ? (
                      <>
                        {d.motif_refus && <p className="text-secondaire">{d.motif_refus}</p>}
                        <Link href={`/sequences/${d.sequence_id}/licence`} className="text-encre underline">
                          {t("demandes.autre_justificatif")}
                        </Link>
                      </>
                    ) : d.decision === "en_attente" ? (
                      <span className="text-secondaire">{t("demandes.verification")}</span>
                    ) : d.licence_id ? (
                      <Link href={`/licences/${d.licence_id}/telechargement`} className={classesBouton("secondaire", "petit")}>
                        <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {t("telecharger")}
                      </Link>
                    ) : null}
                    <Link href={`/demandes/${d.id}`} className="ms-3 text-encre underline">
                      {t("demandes.voir")}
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
        <Panneau id="factures" titre={t("factures.titre")} aide={t("factures.aide")}>
        {factures.length === 0 ? (
          <p className="text-corps text-secondaire">{t("factures.vide")}</p>
        ) : (
          <table className="w-full text-start">
            <thead>
              <tr className={tete}>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.numero")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.sequence")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.date")}</th>
                <th scope="col" className="py-2 pe-4 font-normal">{t("colonnes.montant")}</th>
                <th scope="col" className="py-2 font-normal"><span className="sr-only">{t("colonnes.document")}</span></th>
              </tr>
            </thead>
            <tbody>
              {factures.map((facture) => (
                <tr key={facture.numero} className="border-b border-bordure">
                  <td className="py-3 pe-4 text-corps" dir="ltr">{facture.numero}</td>
                  <td className="py-3 pe-4 text-corps">{facture.sequence_titre ?? t("sans_titre")}</td>
                  <td className="py-3 pe-4 text-corps">{f.dateCourte(facture.emise_le)}</td>
                  <td className="py-3 pe-4 text-corps">{f.prix(facture.montant_millimes)}</td>
                  <td className="py-3 text-end">
                    <a href={`${BASE_API}/licences/${facture.licence_id}/facture.pdf`} download className="text-petit text-encre underline">
                      PDF<span className="sr-only">{t("factures.pdf_sr", { numero: facture.numero })}</span>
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
        <Panneau id="favoris" titre={t("favoris.titre")} aide={t("favoris.aide")}>
        {favoris.length === 0 ? (
          <p className="text-corps text-secondaire">{t("favoris.vide")}</p>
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
