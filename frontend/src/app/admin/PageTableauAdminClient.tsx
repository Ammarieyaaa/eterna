"use client";

import { Coins, FileCheck, Flag, Mail, User } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import {
  BarrePartage,
  BarresListe,
  HistogrammeJours,
} from "@/components/Graphiques";
import { Bouton, LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import { useTextesAdmin, type MessageContact, type Resume, type Statistiques, type Tableau } from "@/lib/admin";
import { api } from "@/lib/api";
import { useFormats } from "@/lib/formats";

type Donnees = {
  resume: Resume;
  tableau: Tableau;
  messages: MessageContact[];
  stats: Statistiques | null;
  /** La personne de l'équipe qu'on salue. */
  nom: string | null;
};

const ICONE = {
  "aria-hidden": true,
  className: "size-5 shrink-0 text-encre",
  strokeWidth: 1.5,
} as const;

/** D1 · Chiffres du mois, ce qui attend une décision, messages reçus, dernières activités. */
export function PageTableauAdminClient() {
  const t = useTranslations("admin_tableau");
  const f = useFormats();
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(() => {
    setErreur(false);
    Promise.all([
      api.lire<Resume>("/admin/resume"),
      api.lire<Tableau>("/admin/tableau"),
      api.lire<MessageContact[]>("/admin/messages"),
      // Les graphiques enrichissent l'écran ; s'ils manquent, le reste s'affiche.
      api.lire<Statistiques>("/admin/statistiques").catch(() => null),
      api.lire<{ nom: string }>("/comptes/moi").catch(() => null),
    ])
      .then(([resume, tableau, messages, stats, moi]) =>
        setDonnees({ resume, tableau, messages, stats, nom: moi?.nom ?? null }),
      )
      .catch(() => setErreur(true));
  }, []);
  useEffect(charger, [charger]);

  async function marquerTraite(id: string) {
    await api.creer(`/admin/messages/${id}/traite`);
    charger();
  }

  const aujourdhui = f.date(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div>
        <h1 className="text-h1 font-semibold">
          {donnees?.nom ? t("bonjour_nom", { nom: donnees.nom }) : t("bonjour")}
        </h1>
        <p className="mt-1 text-corps text-secondaire first-letter:uppercase">
          {aujourdhui}
        </p>
      </div>
      {erreur && (
        <EtatEcran
          etat="erreur"
          message={t("erreur")}
          reessayer={charger}
        />
      )}
      {!erreur && !donnees && (
        <div
          role="status"
          aria-label={t("chargement")}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      )}
      {donnees && <Contenu donnees={donnees} marquerTraite={marquerTraite} />}
    </div>
  );
}

function Contenu({
  donnees: { resume: r, tableau: tab, messages, stats },
  marquerTraite,
}: {
  donnees: Donnees;
  marquerTraite: (id: string) => Promise<void>;
}) {
  const t = useTranslations("admin_tableau");
  const tj = useTranslations("admin_journal");
  const f = useFormats();
  const ta = useTextesAdmin();
  const acteur = (valeur: string) =>
    valeur === "ia" || valeur === "public" || valeur === "systeme" ? tj(`acteurs.${valeur}`) : valeur;
  const attente = r.en_attente;
  const retraits = attente.retraits + attente.signalements;
  const nouveaux = messages.filter((m) => m.statut === "nouveau");
  const aTraiter = [
    retraits > 0 && {
      icone: <Flag {...ICONE} />,
      titre: t("a_traiter.signalements"),
      detail:
        attente.retraits > 0
          ? t("a_traiter.retraits_detail", { n: attente.retraits })
          : t("a_traiter.signalements_detail", { n: attente.signalements }),
      href: "/admin/signalements",
      action: t("a_traiter.traiter"),
      urgent: attente.retraits > 0,
    },
    attente.education > 0 && {
      icone: <FileCheck {...ICONE} />,
      titre: t("a_traiter.education"),
      detail: t("a_traiter.education_detail", { n: attente.education }),
      href: "/admin/education",
      action: t("a_traiter.examiner"),
    },
    (attente.archiveurs ?? 0) > 0 && {
      icone: <User {...ICONE} />,
      titre: t("a_traiter.archiveurs"),
      detail: t("a_traiter.archiveurs_detail", { n: attente.archiveurs ?? 0 }),
      href: "/admin/archiveurs",
      action: t("a_traiter.verifier"),
    },
    tab.virements_a_verser.archiveurs > 0 && {
      icone: <Coins {...ICONE} />,
      titre: t("a_traiter.virements", { date: ta.premierDuMoisSuivant(tab.periode) }),
      detail: t("a_traiter.virements_detail", {
        n: tab.virements_a_verser.archiveurs,
        montant: f.prix(tab.virements_a_verser.montant_millimes),
      }),
      href: "/admin/finances",
      action: t("a_traiter.preparer"),
    },
  ].filter(Boolean) as Array<{
    icone: React.ReactNode;
    titre: string;
    detail: string;
    href: string;
    action: string;
    urgent?: boolean;
  }>;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicateur
          libelle={t("indicateurs.licences")}
          valeur={f.nombre(r.licences_du_mois + tab.licences_gratuites_mois)}
          detail={t("indicateurs.licences_detail", { n: tab.licences_gratuites_mois })}
        />
        <Indicateur
          libelle={t("indicateurs.part_eterna")}
          valeur={f.prix(r.part_eterna_du_mois_millimes)}
          detail={t("indicateurs.part_eterna_detail")}
        />
        <Indicateur
          libelle={t("indicateurs.archiveurs")}
          valeur={f.nombre(tab.archiveurs_actifs)}
          detail={t("indicateurs.archiveurs_detail", { n: tab.nouveaux_archiveurs_mois })}
        />
        <Indicateur
          libelle={t("indicateurs.sequences")}
          valeur={f.nombre(tab.sequences_publiees)}
          detail={t("indicateurs.sequences_detail")}
        />
      </div>

      {stats && <Graphiques stats={stats} resume={r} />}

      <section
        aria-labelledby="titre-a-traiter"
        className="rounded-xl border border-bordure bg-surface p-6"
      >
        <h2 id="titre-a-traiter" className="text-h3 font-semibold">
          {t("a_traiter.titre")}
        </h2>
        {aTraiter.length === 0 ? (
          <p className="mt-3 text-corps text-secondaire">{t("a_traiter.vide")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-bordure border-t border-bordure">
            {aTraiter.map((l) => (
              <li
                key={l.titre}
                className="flex flex-wrap items-center gap-4 py-4"
              >
                {l.icone}
                <div className="min-w-0 flex-1">
                  <p className="text-corps font-medium">{l.titre}</p>
                  <p className="text-petit text-secondaire">{l.detail}</p>
                </div>
                {l.urgent && <Badge etat="bloque">{t("urgent")}</Badge>}
                <LienBouton
                  href={l.href}
                  variante={l.urgent ? "primaire" : "secondaire"}
                  taille="petit"
                >
                  {l.action}
                </LienBouton>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="titre-messages"
        className="rounded-xl border border-bordure bg-surface p-6"
      >
        <h2
          id="titre-messages"
          className="flex items-center gap-2 text-h3 font-semibold"
        >
          <Mail aria-hidden="true" className="size-5" strokeWidth={1.5} />{" "}
          {t("messages.titre")}
          {nouveaux.length > 0 && <Badge etat="non-relu">{t("messages.nouveaux", { n: nouveaux.length })}</Badge>}
        </h2>
        {messages.length === 0 ? (
          <p className="mt-3 text-corps text-secondaire">{t("messages.vide")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-bordure border-t border-bordure">
            {messages.slice(0, 5).map((m) => (
              <li key={m.id} className="flex flex-col gap-2 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-corps font-medium">
                    {m.nom}{" "}
                    <span className="font-normal text-secondaire">
                      · {ta.sujet(m.sujet)}
                    </span>
                  </p>
                  <span className="font-narrow text-meta text-secondaire">
                    {ta.dateHeure(m.cree_le)}
                  </span>
                </div>
                <p dir="auto" className="whitespace-pre-line text-corps text-encre">
                  {m.message}
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={`mailto:${m.email}`}
                    className="text-petit text-encre underline"
                  >
                    {t.rich("messages.repondre", {
                      email: m.email,
                      adresse: (texte) => <span dir="ltr">{texte}</span>,
                    })}
                  </a>
                  {m.statut === "nouveau" ? (
                    <Bouton
                      variante="secondaire"
                      taille="petit"
                      onClick={() => marquerTraite(m.id)}
                    >
                      {t("messages.marquer_traite")}
                    </Bouton>
                  ) : (
                    <Badge etat="valide">{t("messages.traite")}</Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="titre-activite"
        className="rounded-xl border border-bordure bg-surface p-6"
      >
        <div className="flex items-center justify-between">
          <h2 id="titre-activite" className="text-h3 font-semibold">
            {t("activite.titre")}
          </h2>
          <Link
            href="/admin/journal"
            className="text-petit text-encre underline"
          >
            {t("activite.tout")}
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-bordure border-t border-bordure">
          {tab.activite.map((a, i) => (
            <li key={i} className="grid gap-1 py-3 sm:grid-cols-[120px_1fr]">
              <span className="font-narrow text-meta text-secondaire">
                {ta.dateHeure(a.horodatage)}
              </span>
              <span className="text-corps">
                {ta.action(a.action)} <span className="text-secondaire">· {acteur(a.acteur)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const USAGES = ["documentaire", "reseaux", "education"] as const;

/** Les licences des 30 derniers jours, le partage du mois, les usages et le catalogue. */
function Graphiques({
  stats: s,
  resume: r,
}: {
  stats: Statistiques;
  resume: Resume;
}) {
  const t = useTranslations("admin_tableau.graphiques");
  const f = useFormats();
  const licences = s.jours.reduce((n, j) => n + j.licences, 0);
  const montant = s.jours.reduce((n, j) => n + j.montant_millimes, 0);
  const archiveurs = r.ventes_du_mois_millimes - r.part_eterna_du_mois_millimes;
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <section
          aria-labelledby="titre-licences-30"
          className="rounded-xl border border-bordure bg-surface p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titre-licences-30" className="text-h3 font-semibold">
              {t("trente_jours")}
            </h2>
            <p className="text-petit text-secondaire">
              {t.rich("encaisses", {
                n: licences,
                montant: f.prix(montant),
                fort: (texte) => <span className="font-medium text-encre">{texte}</span>,
              })}
            </p>
          </div>
          <HistogrammeJours
            className="mt-6"
            jours={s.jours.map((j) => ({ date: j.date, valeur: j.licences }))}
            libelle={t("histogramme")}
            formater={(v) => t("licences", { n: v })}
          />
        </section>
        <section
          aria-labelledby="titre-usages"
          className="rounded-xl border border-bordure bg-surface p-6"
        >
          <h2 id="titre-usages" className="text-h3 font-semibold">
            {t("usages")}
          </h2>
          <div className="mt-5">
            <BarresListe
              libelle={t("usages_aria")}
              lignes={USAGES.map((cle) => ({
                libelle: t(`usages_libelles.${cle}`),
                valeur: s.usages[cle] ?? 0,
              }))}
            />
          </div>
          {r.ventes_du_mois_millimes > 0 && (
            <div className="mt-6 border-t border-bordure pt-5">
              <p className="mb-3 text-petit font-medium text-encre">
                {t("partage_titre", { montant: f.prix(r.ventes_du_mois_millimes) })}
              </p>
              <BarrePartage
                libelle={t("partage_aria", { archiveurs: f.prix(archiveurs), eterna: f.prix(r.part_eterna_du_mois_millimes) })}
                parts={[
                  {
                    libelle: t("part_archiveurs"),
                    valeur: archiveurs,
                    texte: f.prix(archiveurs),
                    principale: true,
                  },
                  {
                    libelle: t("part_eterna"),
                    valeur: r.part_eterna_du_mois_millimes,
                    texte: f.prix(r.part_eterna_du_mois_millimes),
                  },
                ]}
              />
            </div>
          )}
        </section>
      </div>

      <section
        aria-labelledby="titre-catalogue"
        className="rounded-xl border border-bordure bg-surface p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titre-catalogue" className="text-h3 font-semibold">
            {t("catalogue")}
          </h2>
          <p className="text-petit text-secondaire">
            {t.rich("heures_deposees", {
              duree: f.heures(s.secondes_archives),
              fort: (texte) => <span className="font-medium text-encre">{texte}</span>,
            })}
          </p>
        </div>
        <div className="mt-5 grid gap-8 md:grid-cols-2">
          <div>
            <p className="mb-3 text-petit font-medium text-encre">{t("sequences")}</p>
            <BarresListe
              libelle={t("sequences_aria")}
              lignes={[
                { libelle: t("sequences_statuts.publiee"), valeur: s.sequences.publiee ?? 0 },
                { libelle: t("sequences_statuts.brouillon"), valeur: s.sequences.brouillon ?? 0 },
                { libelle: t("sequences_statuts.bloquee"), valeur: s.sequences.bloquee ?? 0 },
              ]}
            />
          </div>
          {s.langues.length > 0 && (
            <div>
              <p className="mb-3 text-petit font-medium text-encre">
                {t("langues")}
              </p>
              <BarresListe
                libelle={t("langues_aria")}
                lignes={s.langues.map((l) => ({
                  libelle: f.langue(l.code) ?? l.code,
                  valeur: l.archives,
                }))}
                formater={(v) => t("archives", { n: v })}
              />
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function Indicateur({
  libelle,
  valeur,
  detail,
}: {
  libelle: string;
  valeur: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-bordure bg-surface p-6">
      <p className="font-narrow text-meta text-secondaire">{libelle}</p>
      <p className="mt-2 text-h1 font-semibold">{valeur}</p>
      <p className="mt-2 text-petit text-secondaire">{detail}</p>
    </div>
  );
}
