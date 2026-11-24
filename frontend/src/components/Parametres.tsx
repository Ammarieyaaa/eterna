"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { api, ErreurApi } from "@/lib/api";
import { cx } from "@/lib/classes";
import { Download } from "lucide-react";
import { Bouton, classesBouton } from "./Bouton";
import { CaseACocher } from "./CaseACocher";
import { Champ } from "./Champ";
import { seDeconnecter } from "./deconnexion";

/** Compte tel que le renvoie `GET /comptes/moi`. */
export type Compte = {
  id: string;
  email: string;
  nom: string;
  role: "createur" | "archiveur" | "admin";
  organisation: string | null;
  telephone: string | null;
  preferences: Record<string, boolean>;
};

/** Message de l'API (« Le mot de passe actuel est incorrect. »), sinon un message de repli. */
export function message(e: unknown, repli: string): string {
  const detail = e instanceof ErreurApi ? (e.details as { detail?: unknown } | null)?.detail : undefined;
  return typeof detail === "string" ? detail : repli;
}

const classesLien =
  "rounded-sm text-petit font-medium text-encre underline underline-offset-2 hover:no-underline disabled:text-secondaire";

/** Carte d'une section des paramètres (maquettes B10 et C13). */
export function Carte({ id, titre, intro, children }: { id: string; titre: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className="scroll-mt-24 rounded-2xl border border-bordure bg-surface p-7">
      <h2 id={`${id}-titre`} className="text-h3 font-semibold text-encre">
        {titre}
      </h2>
      {intro && <p className="mt-1 text-petit text-secondaire">{intro}</p>}
      <div className="mt-4 divide-y divide-bordure border-t border-bordure">{children}</div>
    </section>
  );
}

/** Ligne libellé / valeur / action. */
export function Ligne({ libelle, valeur, action }: { libelle: string; valeur: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[200px_1fr_auto] sm:items-center sm:gap-6">
      <span className="text-corps text-secondaire">{libelle}</span>
      <span className="min-w-0 break-words text-corps text-encre">{valeur}</span>
      {action && <span className="sm:justify-self-end">{action}</span>}
    </div>
  );
}

/** Ligne qu'on modifie sur place (nom, métier, téléphone…). */
export function LigneModifiable({
  libelle,
  valeur,
  vide,
  enregistrer,
  type = "text",
  aide,
  dir,
  valeurEdition,
  avecMotDePasse = false,
}: {
  libelle: string;
  valeur: string | null;
  vide?: string;
  enregistrer: (valeur: string, motDePasse?: string) => Promise<void>;
  type?: string;
  aide?: string;
  /** Sens d'écriture de la valeur (« ltr » pour un téléphone ou un RIB, même en arabe). */
  dir?: "ltr" | "rtl" | "auto";
  /**
   * Texte de départ du champ, quand la valeur affichée n'est pas la vraie (téléphone masqué,
   * « RIB se terminant par… ») : sinon on modifierait le masque. Par défaut, la valeur.
   */
  valeurEdition?: string | null;
  /** Redemande le mot de passe (changement de RIB). */
  avecMotDePasse?: boolean;
}) {
  const t = useTranslations("parametres");
  const [motDePasse, setMotDePasse] = useState("");
  const [edition, setEdition] = useState(false);
  const depart = valeurEdition === undefined ? valeur : valeurEdition;
  const [texte, setTexte] = useState(depart ?? "");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function valider(evenement: FormEvent) {
    evenement.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      await enregistrer(texte.trim(), avecMotDePasse ? motDePasse : undefined);
      setMotDePasse("");
      setEdition(false);
    } catch (e) {
      setErreur(message(e, t("enregistrement_echoue")));
    } finally {
      setOccupe(false);
    }
  }

  if (!edition) {
    return (
      <Ligne
        libelle={libelle}
        valeur={valeur ? <span dir={dir}>{valeur}</span> : <span className="text-secondaire">{vide ?? t("non_renseigne")}</span>}
        action={
          <button
            type="button"
            className={classesLien}
            onClick={() => {
              setTexte(depart ?? "");
              setEdition(true);
            }}
          >
            {t("modifier")}
          </button>
        }
      />
    );
  }
  return (
    <form onSubmit={valider} className="flex flex-col gap-3 py-4">
      <Champ
        libelle={libelle}
        type={type}
        dir={dir}
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        aide={aide}
        erreur={erreur ?? undefined}
        autoFocus
      />
      {avecMotDePasse && (
        <Champ
          libelle={t("mot_de_passe_confirmer_changement")}
          type="password"
          autoComplete="current-password"
          required
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
        />
      )}
      <div className="flex gap-3">
        <Bouton type="submit" taille="petit" disabled={occupe}>
          {occupe ? t("enregistrement") : t("enregistrer")}
        </Bouton>
        <Bouton
          variante="secondaire"
          taille="petit"
          onClick={() => {
            setTexte(depart ?? "");
            setMotDePasse("");
            setEdition(false);
            setErreur(null);
          }}
        >
          {t("annuler")}
        </Bouton>
      </div>
    </form>
  );
}

/** Mot de passe : actuel, nouveau et confirmation ; les autres appareils sont déconnectés. */
export function LigneMotDePasse() {
  const t = useTranslations("parametres");
  const [edition, setEdition] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [retour, setRetour] = useState<{ ok: boolean; texte: string } | null>(null);

  async function valider(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const d = new FormData(evenement.currentTarget);
    const nouveau = String(d.get("nouveau") ?? "");
    if (nouveau.length < 8) return setRetour({ ok: false, texte: t("mdp_trop_court") });
    if (nouveau !== String(d.get("confirmation") ?? ""))
      return setRetour({ ok: false, texte: t("mdp_differents") });
    setOccupe(true);
    setRetour(null);
    try {
      await api.creer("/comptes/moi/mot-de-passe", { actuel: String(d.get("actuel") ?? ""), nouveau });
      setEdition(false);
      setRetour({ ok: true, texte: t("mdp_change") });
    } catch (e) {
      setRetour({ ok: false, texte: message(e, t("changement_echoue")) });
    } finally {
      setOccupe(false);
    }
  }

  if (!edition) {
    return (
      <>
        <Ligne
          libelle={t("mot_de_passe")}
          valeur="••••••••••"
          action={
            <button type="button" className={classesLien} onClick={() => setEdition(true)}>
              {t("modifier")}
            </button>
          }
        />
        {retour && (
          <p role="status" className={cx("pb-4 text-petit", retour.ok ? "text-succes" : "text-erreur")}>
            {retour.texte}
          </p>
        )}
      </>
    );
  }
  return (
    <form onSubmit={valider} className="flex flex-col gap-4 py-4" noValidate>
      <Champ libelle={t("mdp_actuel")} name="actuel" type="password" autoComplete="current-password" required autoFocus />
      <Champ libelle={t("mdp_nouveau")} name="nouveau" type="password" autoComplete="new-password" aide={t("mdp_aide")} required />
      <Champ libelle={t("mdp_confirmation")} name="confirmation" type="password" autoComplete="new-password" required />
      {retour && !retour.ok && (
        <p role="alert" className="text-petit text-erreur">
          {retour.texte}
        </p>
      )}
      <div className="flex gap-3">
        <Bouton type="submit" taille="petit" disabled={occupe}>
          {occupe ? t("enregistrement") : t("changer_mdp")}
        </Bouton>
        <Bouton variante="secondaire" taille="petit" onClick={() => (setEdition(false), setRetour(null))}>
          {t("annuler")}
        </Bouton>
      </div>
    </form>
  );
}

/** Sessions ouvertes et « Déconnecter les autres appareils ». */
export function LigneSessions() {
  const t = useTranslations("parametres");
  const [total, setTotal] = useState<number | null>(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    api
      .lire<{ total: number }>("/comptes/moi/sessions")
      .then((r) => setTotal(r.total))
      .catch(() => setTotal(null));
  }, []);

  async function fermerAutres() {
    setOccupe(true);
    try {
      setTotal((await api.creer<{ total: number }>("/comptes/moi/sessions/fermer-autres")).total);
    } finally {
      setOccupe(false);
    }
  }

  const autres = total === null ? 0 : total - 1;
  return (
    <Ligne
      libelle={t("sessions")}
      valeur={total === null ? t("ce_navigateur") : t("ce_navigateur_et_autres", { autres })}
      action={
        autres > 0 ? (
          <button type="button" className={classesLien} onClick={fermerAutres} disabled={occupe}>
            {t("deconnecter_autres")}
          </button>
        ) : undefined
      }
    />
  );
}

/** Préférences de notification (cases) ; enregistrées tout de suite. */
export function Notifications({
  compte,
  choix,
}: {
  compte: Compte;
  choix: ReadonlyArray<{ cle: string; libelle: string; parDefaut: boolean }>;
}) {
  const [valeurs, setValeurs] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(choix.map((c) => [c.cle, compte.preferences?.[c.cle] ?? c.parDefaut])),
  );
  const t = useTranslations("parametres");
  const [erreur, setErreur] = useState<string | null>(null);

  async function basculer(cle: string, coche: boolean) {
    const avant = valeurs;
    setValeurs({ ...valeurs, [cle]: coche });
    setErreur(null);
    try {
      await api.modifier("/comptes/moi", { preferences: { [cle]: coche } });
    } catch {
      setValeurs(avant);
      setErreur(t("choix_non_enregistre"));
    }
  }

  return (
    <div className="flex flex-col gap-4 py-5">
      {choix.map((c) => (
        <CaseACocher key={c.cle} libelle={c.libelle} checked={valeurs[c.cle]} onChange={(e) => basculer(c.cle, e.target.checked)} />
      ))}
      {erreur && (
        <p role="alert" className="text-petit text-erreur">
          {erreur}
        </p>
      )}
    </div>
  );
}

/** « Télécharger mes données » et « Supprimer mon compte » (confirmation par mot de passe). */
export function Confidentialite({ texteSuppression }: { texteSuppression: string }) {
  const t = useTranslations("parametres");
  const [confirmation, setConfirmation] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const idDialogue = useId();

  async function supprimer(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    setOccupe(true);
    setErreur(null);
    try {
      await api.creer("/comptes/moi/suppression", {
        mot_de_passe: String(new FormData(evenement.currentTarget).get("mot_de_passe") ?? ""),
      });
      window.location.assign("/");
    } catch (e) {
      setErreur(message(e, t("suppression_echouee")));
      setOccupe(false);
    }
  }

  return (
    <>
      <Ligne
        libelle={t("mes_donnees")}
        valeur={t("mes_donnees_detail")}
        action={
          <a href="/api/comptes/moi/donnees" download className={classesBouton("primaire", "petit")}>
            <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("telecharger")}
          </a>
        }
      />
      <Ligne
        libelle={t("mon_compte")}
        valeur={texteSuppression}
        action={
          !confirmation && (
            <button
              type="button"
              aria-controls={idDialogue}
              className="rounded-sm text-petit font-medium text-erreur underline underline-offset-2 hover:no-underline"
              onClick={() => setConfirmation(true)}
            >
              {t("supprimer_compte")}
            </button>
          )
        }
      />
      {confirmation && (
        <form id={idDialogue} onSubmit={supprimer} className="flex flex-col gap-4 rounded-xl bg-surface p-5" role="group" aria-label={t("confirmer_suppression")}>
          <p className="text-corps text-encre">
            {t("suppression_avertissement")}
          </p>
          <Champ libelle={t("mot_de_passe_confirmer")} name="mot_de_passe" type="password" autoComplete="current-password" required autoFocus />
          {erreur && (
            <p role="alert" className="text-petit text-erreur">
              {erreur}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={occupe}
              className="h-10 rounded-full bg-erreur px-5 text-petit font-medium text-inverse hover:opacity-90 disabled:opacity-60"
            >
              {occupe ? t("suppression") : t("supprimer_definitivement")}
            </button>
            <Bouton variante="secondaire" taille="petit" onClick={() => (setConfirmation(false), setErreur(null))}>
              {t("annuler")}
            </Bouton>
          </div>
        </form>
      )}
    </>
  );
}

/** Menu de la page (ancres) puis « Se déconnecter », comme la maquette B10. */
export function MenuParametres({ sections }: { sections: ReadonlyArray<{ id: string; libelle: string }> }) {
  const t = useTranslations("parametres");
  const [actif, setActif] = useState(sections[0]?.id);
  // L'onglet en surbrillance suit la section lue pendant le défilement :
  // la dernière section dont le haut est passé sous l'en-tête, ou la dernière tout court en bas de page.
  useEffect(() => {
    function suivre() {
      const enBas = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let courante = sections[0]?.id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 160) courante = s.id;
      }
      if (enBas) courante = sections[sections.length - 1]?.id;
      if (courante) setActif(courante);
    }
    window.addEventListener("scroll", suivre, { passive: true });
    return () => window.removeEventListener("scroll", suivre);
  }, [sections]);
  return (
    <nav aria-label={t("sections")} className="sticky top-[72px] z-10 -mx-6 bg-fond px-6 py-2 lg:top-28 lg:mx-0 lg:self-start lg:px-0 lg:py-0">
      <ul className="flex gap-1 overflow-x-auto lg:flex-col">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              onClick={() => setActif(s.id)}
              aria-current={actif === s.id ? "true" : undefined}
              className={cx(
                "block whitespace-nowrap rounded-lg px-3 py-2.5 text-corps hover:bg-surface",
                actif === s.id ? "bg-surface font-medium text-encre" : "text-secondaire",
              )}
            >
              {s.libelle}
            </a>
          </li>
        ))}
        <li className="hidden border-t border-bordure pt-2 lg:mt-2 lg:block">
          <button type="button" onClick={seDeconnecter} className="w-full rounded-lg px-3 py-2.5 text-start text-corps text-secondaire hover:bg-surface hover:text-encre">
            {t("se_deconnecter")}
          </button>
        </li>
      </ul>
    </nav>
  );
}
