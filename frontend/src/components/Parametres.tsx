"use client";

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
  vide = "Non renseigné",
  enregistrer,
  type = "text",
  aide,
  avecMotDePasse = false,
}: {
  libelle: string;
  valeur: string | null;
  vide?: string;
  enregistrer: (valeur: string, motDePasse?: string) => Promise<void>;
  type?: string;
  aide?: string;
  /** Redemande le mot de passe (changement de RIB). */
  avecMotDePasse?: boolean;
}) {
  const [motDePasse, setMotDePasse] = useState("");
  const [edition, setEdition] = useState(false);
  const [texte, setTexte] = useState(valeur ?? "");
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
      setErreur(message(e, "L'enregistrement a échoué. Réessayez."));
    } finally {
      setOccupe(false);
    }
  }

  if (!edition) {
    return (
      <Ligne
        libelle={libelle}
        valeur={valeur || <span className="text-secondaire">{vide}</span>}
        action={
          <button type="button" className={classesLien} onClick={() => setEdition(true)}>
            Modifier
          </button>
        }
      />
    );
  }
  return (
    <form onSubmit={valider} className="flex flex-col gap-3 py-4">
      <Champ libelle={libelle} type={type} value={texte} onChange={(e) => setTexte(e.target.value)} aide={aide} erreur={erreur ?? undefined} autoFocus />
      {avecMotDePasse && (
        <Champ
          libelle="Votre mot de passe, pour confirmer ce changement"
          type="password"
          autoComplete="current-password"
          required
          value={motDePasse}
          onChange={(e) => setMotDePasse(e.target.value)}
        />
      )}
      <div className="flex gap-3">
        <Bouton type="submit" taille="petit" disabled={occupe}>
          {occupe ? "Enregistrement…" : "Enregistrer"}
        </Bouton>
        <Bouton
          variante="secondaire"
          taille="petit"
          onClick={() => {
            setTexte(valeur ?? "");
            setMotDePasse("");
            setEdition(false);
            setErreur(null);
          }}
        >
          Annuler
        </Bouton>
      </div>
    </form>
  );
}

/** Mot de passe : actuel, nouveau et confirmation ; les autres appareils sont déconnectés. */
export function LigneMotDePasse() {
  const [edition, setEdition] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [retour, setRetour] = useState<{ ok: boolean; texte: string } | null>(null);

  async function valider(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const d = new FormData(evenement.currentTarget);
    const nouveau = String(d.get("nouveau") ?? "");
    if (nouveau.length < 8) return setRetour({ ok: false, texte: "Le nouveau mot de passe doit faire au moins 8 caractères." });
    if (nouveau !== String(d.get("confirmation") ?? ""))
      return setRetour({ ok: false, texte: "Les deux mots de passe ne sont pas identiques." });
    setOccupe(true);
    setRetour(null);
    try {
      await api.creer("/comptes/moi/mot-de-passe", { actuel: String(d.get("actuel") ?? ""), nouveau });
      setEdition(false);
      setRetour({ ok: true, texte: "Mot de passe changé. Vos autres appareils ont été déconnectés." });
    } catch (e) {
      setRetour({ ok: false, texte: message(e, "Le changement a échoué. Réessayez.") });
    } finally {
      setOccupe(false);
    }
  }

  if (!edition) {
    return (
      <>
        <Ligne
          libelle="Mot de passe"
          valeur="••••••••••"
          action={
            <button type="button" className={classesLien} onClick={() => setEdition(true)}>
              Modifier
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
      <Champ libelle="Mot de passe actuel" name="actuel" type="password" autoComplete="current-password" required autoFocus />
      <Champ libelle="Nouveau mot de passe" name="nouveau" type="password" autoComplete="new-password" aide="Au moins 8 caractères." required />
      <Champ libelle="Confirmez le nouveau mot de passe" name="confirmation" type="password" autoComplete="new-password" required />
      {retour && !retour.ok && (
        <p role="alert" className="text-petit text-erreur">
          {retour.texte}
        </p>
      )}
      <div className="flex gap-3">
        <Bouton type="submit" taille="petit" disabled={occupe}>
          {occupe ? "Enregistrement…" : "Changer le mot de passe"}
        </Bouton>
        <Bouton variante="secondaire" taille="petit" onClick={() => (setEdition(false), setRetour(null))}>
          Annuler
        </Bouton>
      </div>
    </form>
  );
}

/** Sessions ouvertes et « Déconnecter les autres appareils ». */
export function LigneSessions() {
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
      libelle="Sessions ouvertes"
      valeur={
        total === null
          ? "Ce navigateur"
          : autres > 0
            ? `Ce navigateur et ${autres} autre${autres > 1 ? "s" : ""} appareil${autres > 1 ? "s" : ""}`
            : "Ce navigateur seulement"
      }
      action={
        autres > 0 ? (
          <button type="button" className={classesLien} onClick={fermerAutres} disabled={occupe}>
            Déconnecter les autres appareils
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
  const [erreur, setErreur] = useState<string | null>(null);

  async function basculer(cle: string, coche: boolean) {
    const avant = valeurs;
    setValeurs({ ...valeurs, [cle]: coche });
    setErreur(null);
    try {
      await api.modifier("/comptes/moi", { preferences: { [cle]: coche } });
    } catch {
      setValeurs(avant);
      setErreur("Votre choix n'a pas été enregistré. Réessayez.");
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
      setErreur(message(e, "La suppression a échoué. Réessayez."));
      setOccupe(false);
    }
  }

  return (
    <>
      <Ligne
        libelle="Mes données"
        valeur="Une copie de tout ce que nous gardons sur vous"
        action={
          <a href="/api/comptes/moi/donnees" download className={classesBouton("primaire", "petit")}>
            <Download aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Télécharger
          </a>
        }
      />
      <Ligne
        libelle="Mon compte"
        valeur={texteSuppression}
        action={
          !confirmation && (
            <button
              type="button"
              aria-controls={idDialogue}
              className="rounded-sm text-petit font-medium text-erreur underline underline-offset-2 hover:no-underline"
              onClick={() => setConfirmation(true)}
            >
              Supprimer mon compte
            </button>
          )
        }
      />
      {confirmation && (
        <form id={idDialogue} onSubmit={supprimer} className="flex flex-col gap-4 rounded-xl bg-surface p-5" role="group" aria-label="Confirmer la suppression">
          <p className="text-corps text-encre">
            Votre nom, votre e-mail et vos préférences seront effacés. Cette action ne peut pas être annulée.
          </p>
          <Champ libelle="Votre mot de passe, pour confirmer" name="mot_de_passe" type="password" autoComplete="current-password" required autoFocus />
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
              {occupe ? "Suppression…" : "Supprimer définitivement"}
            </button>
            <Bouton variante="secondaire" taille="petit" onClick={() => (setConfirmation(false), setErreur(null))}>
              Annuler
            </Bouton>
          </div>
        </form>
      )}
    </>
  );
}

/** Menu de la page (ancres) puis « Se déconnecter », comme la maquette B10. */
export function MenuParametres({ sections }: { sections: ReadonlyArray<{ id: string; libelle: string }> }) {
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
    <nav aria-label="Sections des paramètres" className="sticky top-[72px] z-10 -mx-6 bg-fond px-6 py-2 lg:top-28 lg:mx-0 lg:self-start lg:px-0 lg:py-0">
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
          <button type="button" onClick={seDeconnecter} className="w-full rounded-lg px-3 py-2.5 text-left text-corps text-secondaire hover:bg-surface hover:text-encre">
            Se déconnecter
          </button>
        </li>
      </ul>
    </nav>
  );
}
