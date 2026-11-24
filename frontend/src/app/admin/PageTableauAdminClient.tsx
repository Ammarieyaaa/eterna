"use client";

import { Coins, FileCheck, Flag, Mail, User } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import {
  BarrePartage,
  BarresListe,
  HistogrammeJours,
} from "@/components/Graphiques";
import { Bouton, LienBouton } from "@/components/Bouton";
import { EtatEcran } from "@/components/EtatEcran";
import {
  dateHeure,
  libelleAction,
  premierDuMoisSuivant,
  SUJETS_CONTACT,
  type MessageContact,
  type Resume,
  type Statistiques,
  type Tableau,
} from "@/lib/admin";
import { api } from "@/lib/api";
import { formaterPrix, nomLangue } from "@/lib/recherche";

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

  const aujourdhui = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div>
        <h1 className="text-h1 font-semibold">
          Bonjour{donnees?.nom ? `, ${donnees.nom}` : ""}
        </h1>
        <p className="mt-1 text-corps text-secondaire first-letter:uppercase">
          {aujourdhui}
        </p>
      </div>
      {erreur && (
        <EtatEcran
          etat="erreur"
          message="Le tableau de bord n'a pas pu être chargé."
          reessayer={charger}
        />
      )}
      {!erreur && !donnees && (
        <div
          role="status"
          aria-label="Chargement du tableau de bord"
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
  donnees: { resume: r, tableau: t, messages, stats },
  marquerTraite,
}: {
  donnees: Donnees;
  marquerTraite: (id: string) => Promise<void>;
}) {
  const attente = r.en_attente;
  const retraits = attente.retraits + attente.signalements;
  const nouveaux = messages.filter((m) => m.statut === "nouveau");
  const aTraiter = [
    retraits > 0 && {
      icone: <Flag {...ICONE} />,
      titre: "Signalements et demandes de retrait",
      detail:
        attente.retraits > 0
          ? `${attente.retraits} demande${attente.retraits > 1 ? "s" : ""} de retrait : la séquence est déjà bloquée`
          : `${attente.signalements} signalement${attente.signalements > 1 ? "s" : ""} à décider`,
      href: "/admin/signalements",
      action: "Traiter",
      urgent: attente.retraits > 0,
    },
    attente.education > 0 && {
      icone: <FileCheck {...ICONE} />,
      titre: "Demandes de licence éducation",
      detail: `${attente.education} justificatif${attente.education > 1 ? "s" : ""} à vérifier`,
      href: "/admin/education",
      action: "Examiner",
    },
    (attente.archiveurs ?? 0) > 0 && {
      icone: <User {...ICONE} />,
      titre: "Nouveaux archiveurs",
      detail: `${attente.archiveurs} compte${(attente.archiveurs ?? 0) > 1 ? "s" : ""} à vérifier avant leur première publication`,
      href: "/admin/archiveurs",
      action: "Vérifier",
    },
    t.virements_a_verser.archiveurs > 0 && {
      icone: <Coins {...ICONE} />,
      titre: `Virements du ${premierDuMoisSuivant(t.periode)}`,
      detail: `${t.virements_a_verser.archiveurs} archiveur${t.virements_a_verser.archiveurs > 1 ? "s" : ""}, ${formaterPrix(t.virements_a_verser.montant_millimes)} à verser`,
      href: "/admin/finances",
      action: "Préparer",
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
          libelle="Licences ce mois"
          valeur={String(r.licences_du_mois + t.licences_gratuites_mois)}
          detail={`dont ${t.licences_gratuites_mois} gratuite${t.licences_gratuites_mois > 1 ? "s" : ""} pour l'éducation`}
        />
        <Indicateur
          libelle="Part Eterna ce mois"
          valeur={formaterPrix(r.part_eterna_du_mois_millimes)}
          detail="20 % des licences payantes"
        />
        <Indicateur
          libelle="Archiveurs actifs"
          valeur={String(t.archiveurs_actifs)}
          detail={`${t.nouveaux_archiveurs_mois} nouveau${t.nouveaux_archiveurs_mois > 1 ? "x" : ""} ce mois`}
        />
        <Indicateur
          libelle="Séquences publiées"
          valeur={String(t.sequences_publiees)}
          detail="visibles dans la recherche"
        />
      </div>

      {stats && <Graphiques stats={stats} resume={r} />}

      <section
        aria-labelledby="titre-a-traiter"
        className="rounded-xl border border-bordure bg-surface p-6"
      >
        <h2 id="titre-a-traiter" className="text-h3 font-semibold">
          À traiter
        </h2>
        {aTraiter.length === 0 ? (
          <p className="mt-3 text-corps text-secondaire">
            Rien n&apos;attend de décision. Tout est à jour.
          </p>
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
                {l.urgent && <Badge etat="bloque">Urgent</Badge>}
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
          Messages « Nous écrire »
          {nouveaux.length > 0 && (
            <Badge etat="non-relu">
              {nouveaux.length} nouveau{nouveaux.length > 1 ? "x" : ""}
            </Badge>
          )}
        </h2>
        {messages.length === 0 ? (
          <p className="mt-3 text-corps text-secondaire">Aucun message reçu.</p>
        ) : (
          <ul className="mt-3 divide-y divide-bordure border-t border-bordure">
            {messages.slice(0, 5).map((m) => (
              <li key={m.id} className="flex flex-col gap-2 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-corps font-medium">
                    {m.nom}{" "}
                    <span className="font-normal text-secondaire">
                      · {SUJETS_CONTACT[m.sujet] ?? m.sujet}
                    </span>
                  </p>
                  <span className="font-narrow text-meta text-secondaire">
                    {dateHeure(m.cree_le)}
                  </span>
                </div>
                <p className="whitespace-pre-line text-corps text-encre">
                  {m.message}
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={`mailto:${m.email}`}
                    className="text-petit text-encre underline"
                  >
                    Répondre à {m.email}
                  </a>
                  {m.statut === "nouveau" ? (
                    <Bouton
                      variante="secondaire"
                      taille="petit"
                      onClick={() => marquerTraite(m.id)}
                    >
                      Marquer comme traité
                    </Bouton>
                  ) : (
                    <Badge etat="valide">Traité</Badge>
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
            Dernières activités
          </h2>
          <Link
            href="/admin/journal"
            className="text-petit text-encre underline"
          >
            Voir tout le journal
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-bordure border-t border-bordure">
          {t.activite.map((a, i) => (
            <li key={i} className="grid gap-1 py-3 sm:grid-cols-[120px_1fr]">
              <span className="font-narrow text-meta text-secondaire">
                {dateHeure(a.horodatage)}
              </span>
              <span className="text-corps">
                {libelleAction(a.action)}{" "}
                <span className="text-secondaire">· {a.acteur}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const USAGES = [
  ["documentaire", "Documentaire"],
  ["reseaux", "Réseaux sociaux"],
  ["education", "Éducation (gratuite)"],
] as const;

/** Les licences des 30 derniers jours, le partage du mois, les usages et le catalogue. */
function Graphiques({
  stats: s,
  resume: r,
}: {
  stats: Statistiques;
  resume: Resume;
}) {
  const licences = s.jours.reduce((n, j) => n + j.licences, 0);
  const montant = s.jours.reduce((n, j) => n + j.montant_millimes, 0);
  const archiveurs = r.ventes_du_mois_millimes - r.part_eterna_du_mois_millimes;
  const heures = Math.round((s.secondes_archives / 3600) * 10) / 10;
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <section
          aria-labelledby="titre-licences-30"
          className="rounded-xl border border-bordure bg-surface p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titre-licences-30" className="text-h3 font-semibold">
              Licences des 30 derniers jours
            </h2>
            <p className="text-petit text-secondaire">
              <span className="font-medium text-encre">{licences}</span> licence
              {licences > 1 ? "s" : ""},{" "}
              <span className="font-medium text-encre">
                {formaterPrix(montant)}
              </span>{" "}
              encaissés
            </p>
          </div>
          <HistogrammeJours
            className="mt-6"
            jours={s.jours.map((j) => ({ date: j.date, valeur: j.licences }))}
            libelle="Licences actives créées par jour, sur les 30 derniers jours"
            formater={(v) => `${v} licence${v > 1 ? "s" : ""}`}
          />
        </section>
        <section
          aria-labelledby="titre-usages"
          className="rounded-xl border border-bordure bg-surface p-6"
        >
          <h2 id="titre-usages" className="text-h3 font-semibold">
            Usages des licences
          </h2>
          <div className="mt-5">
            <BarresListe
              libelle="Licences actives par usage"
              lignes={USAGES.map(([cle, libelle]) => ({
                libelle,
                valeur: s.usages[cle] ?? 0,
              }))}
            />
          </div>
          {r.ventes_du_mois_millimes > 0 && (
            <div className="mt-6 border-t border-bordure pt-5">
              <p className="mb-3 text-petit font-medium text-encre">
                Partage des {formaterPrix(r.ventes_du_mois_millimes)} vendus ce
                mois
              </p>
              <BarrePartage
                libelle={`Partage des ventes du mois : ${formaterPrix(archiveurs)} pour les archiveurs, ${formaterPrix(r.part_eterna_du_mois_millimes)} pour Eterna`}
                parts={[
                  {
                    libelle: "80 % archiveurs",
                    valeur: archiveurs,
                    texte: formaterPrix(archiveurs),
                    principale: true,
                  },
                  {
                    libelle: "20 % Eterna",
                    valeur: r.part_eterna_du_mois_millimes,
                    texte: formaterPrix(r.part_eterna_du_mois_millimes),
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
            Catalogue
          </h2>
          <p className="text-petit text-secondaire">
            <span className="font-medium text-encre">
              {String(heures).replace(".", ",")} h
            </span>{" "}
            d&apos;archives déposées
          </p>
        </div>
        <div className="mt-5 grid gap-8 md:grid-cols-2">
          <div>
            <p className="mb-3 text-petit font-medium text-encre">Séquences</p>
            <BarresListe
              libelle="Séquences par statut"
              lignes={[
                {
                  libelle: "Publiées, visibles dans la recherche",
                  valeur: s.sequences.publiee ?? 0,
                },
                {
                  libelle: "En vérification par leur archiveur",
                  valeur: s.sequences.brouillon ?? 0,
                },
                {
                  libelle: "Bloquées (droits ou accord manquant)",
                  valeur: s.sequences.bloquee ?? 0,
                },
              ]}
            />
          </div>
          {s.langues.length > 0 && (
            <div>
              <p className="mb-3 text-petit font-medium text-encre">
                Langues parlées dans les archives
              </p>
              <BarresListe
                libelle="Archives par langue parlée"
                lignes={s.langues.map((l) => ({
                  libelle: nomLangue(l.code) ?? l.code,
                  valeur: l.archives,
                }))}
                formater={(v) => `${v} archive${v > 1 ? "s" : ""}`}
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
