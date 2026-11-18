"use client";

import { Badge } from "@/components/Badge";
import { Bouton } from "@/components/Bouton";
import { CaseACocher } from "@/components/CaseACocher";
import { Champ } from "@/components/Champ";
import { ChampRecherche } from "@/components/ChampRecherche";
import { EnTeteAdmin } from "@/components/EnTeteAdmin";
import { EnTeteArchiveur } from "@/components/EnTeteArchiveur";
import { EnTeteSite } from "@/components/EnTeteSite";
import { EtatEcran } from "@/components/EtatEcran";
import { Logo } from "@/components/Logo";
import { NavigationAdmin } from "@/components/NavigationAdmin";
import { NavigationArchiveur } from "@/components/NavigationArchiveur";
import { Onglets } from "@/components/Onglets";
import { PiedDePage } from "@/components/PiedDePage";
import { Tableau } from "@/components/Tableau";
import type { Utilisateur } from "@/lib/utilisateur";

const CREATRICE: Utilisateur = { id: "1", nom: "Nadia Benali", courriel: "nadia.benali@exemple.com", role: "createur" };
const ARCHIVEUR: Utilisateur = { id: "2", nom: "Fonds Mémoire du Sud", courriel: "fonds@exemple.com", role: "archiveur", fonction: "Archiveur" };
const ADMIN: Utilisateur = { id: "3", nom: "Ines", courriel: "ines@exemple.com", role: "admin", fonction: "Équipe Eterna, modération" };

const COULEURS = [
  ["fond", "#FFFFFF"],
  ["surface", "#F1F3F1"],
  ["sureleve", "#E6E9E6"],
  ["bordure", "#E2E5E2"],
  ["bordure-forte", "#C9CEC9"],
  ["encre", "#172033"],
  ["secondaire", "#6A6F77"],
  ["attenue", "#8E939A"],
  ["succes", "#2F7D4F"],
  ["alerte", "#A8650A"],
  ["erreur", "#D0382B"],
  ["sous-titre", "#F5D547"],
] as const;

const STYLES = [
  ["Display 64/68", "text-display font-semibold", "Retrouvez la scène exacte."],
  ["H1 40/46", "text-h1 font-semibold", "Tableau de bord"],
  ["H2 28/34", "text-h2 font-semibold", "Explorer les archives"],
  ["H3 20/26", "text-h3 font-semibold", "En préparation"],
  ["Corps large 18/28", "text-corps-large", "Déposez-les : vous vérifiez tout, vous fixez le prix."],
  ["Corps 16/24", "text-corps", "Les 3 personnes visibles ont donné leur accord."],
  ["Petit 14/20", "text-petit", "Gratuit pour l'éducation, sur justificatif."],
  ["Légende 14/18 (Narrow)", "font-narrow text-legende", "Montréal, Québec, 1962"],
  ["Timecode 13/16 (Narrow)", "font-narrow text-timecode", "00:34 / 01:40"],
  ["Méta 15/20 (Narrow)", "font-narrow text-meta", "Dakar, 1974, en wolof, 2 min 10"],
  ["Parole 21/32 (Newsreader)", "font-parole text-parole", "« Ça faisait trois jours qu'il neigeait. »"],
  ["Parole petite 17/26", "font-parole text-parole-petite", "« Le samedi, des musiciens jouaient entre les étals. »"],
] as const;

type Sequence = { id: string; titre: string; langue: string; duree: string; statut: "non-relu" | "valide" | "bloque" };
const SEQUENCES: Sequence[] = [
  { id: "a", titre: "L'ouverture du souk à l'aube", langue: "derja", duree: "38 s", statut: "non-relu" },
  { id: "b", titre: "La rue des dinandiers", langue: "derja", duree: "24 s", statut: "valide" },
  { id: "c", titre: "Le marché aux épices", langue: "derja", duree: "42 s", statut: "bloque" },
];

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-6 border-t border-bordure py-12">
      <h2 className="text-h2 font-semibold">{titre}</h2>
      {children}
    </section>
  );
}

export function Vitrine() {
  return (
    <main className="mx-auto max-w-[1440px] px-6 py-12 lg:px-16">
      <h1 className="text-h1 font-semibold">Styleguide Eterna</h1>
      <p className="mt-2 text-corps text-secondaire">Jetons « table lumineuse » et composants du socle (S-03).</p>

      <Section titre="Couleurs">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {COULEURS.map(([nom, hex]) => (
            <li key={nom} className="flex flex-col gap-2">
              <span className="h-16 rounded-lg border border-bordure" style={{ background: `var(--color-${nom})` }} />
              <span className="text-petit font-medium">{nom}</span>
              <span className="font-narrow text-legende text-secondaire">{hex}</span>
            </li>
          ))}
        </ul>
        <p className="text-petit text-secondaire">
          Rouge : point du logo, erreurs, « Bloqué », suppressions. Jaune : sous-titres sur la vidéo seulement.
        </p>
        <div className="flex w-fit items-center rounded-lg bg-encre px-6 py-4">
          <p className="text-corps-large font-medium text-sous-titre">Ça faisait trois jours qu&apos;il neigeait.</p>
        </div>
      </Section>

      <Section titre="Typographie">
        <dl className="flex flex-col gap-5">
          {STYLES.map(([nom, classes, exemple]) => (
            <div key={nom} className="grid gap-2 md:grid-cols-[220px_1fr] md:items-baseline">
              <dt className="text-petit text-secondaire">{nom}</dt>
              <dd className={classes}>{exemple}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section titre="Logo, boutons et badges">
        <Logo />
        <div className="flex flex-wrap items-center gap-3">
          <Bouton>Choisir une licence</Bouton>
          <Bouton variante="secondaire">Ajouter aux favoris</Bouton>
          <Bouton taille="petit">Chercher</Bouton>
          <Bouton variante="secondaire" taille="petit">
            Vérifier
          </Bouton>
          <Bouton disabled>Indisponible</Bouton>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Badge etat="valide" />
          <Badge etat="non-relu" />
          <Badge etat="bloque" />
          <Badge etat="en-traitement" />
          <Badge>Médina de Tunis, 1990</Badge>
        </div>
      </Section>

      <Section titre="Formulaires">
        <div className="grid max-w-[760px] gap-6">
          <ChampRecherche />
          <ChampRecherche taille="compact" libelle="Rechercher dans mes archives" placeholder="Rechercher dans mes archives" />
          <Champ libelle="Adresse e-mail" type="email" placeholder="nom@exemple.com" aide="Nous ne la partageons avec personne." />
          <Champ libelle="Prix de la licence documentaire (DT)" defaultValue="-4" erreur="Le prix doit être positif." />
          <CaseACocher libelle="J'ai vérifié la transcription" aide="Rien n'est publié sans votre validation." />
        </div>
      </Section>

      <Section titre="Onglets et tableau">
        <Onglets
          libelle="Séquence"
          onglets={[
            {
              id: "transcription",
              libelle: "Transcription",
              contenu: <p className="font-parole text-parole">« Ça faisait trois jours qu&apos;il neigeait. »</p>,
            },
            { id: "droits", libelle: "Droits", contenu: <p>Accord des personnes filmées.</p> },
            { id: "similaires", libelle: "Vidéos similaires", contenu: <p>Aucune vidéo similaire.</p> },
          ]}
        />
        <Tableau
          legende="Séquences prêtes à vérifier"
          lignes={SEQUENCES}
          cleLigne={(ligne) => ligne.id}
          colonnes={[
            { cle: "titre", titre: "Séquence" },
            { cle: "langue", titre: "Langue" },
            { cle: "duree", titre: "Durée", rendu: (ligne) => <span className="font-narrow text-meta">{ligne.duree}</span> },
            { cle: "statut", titre: "Statut", rendu: (ligne) => <Badge etat={ligne.statut} /> },
            {
              cle: "action",
              titre: "Action",
              titreMasque: true,
              alignement: "droite",
              rendu: () => (
                <Bouton variante="secondaire" taille="petit">
                  Vérifier
                </Bouton>
              ),
            },
          ]}
        />
        <Tableau legende="Tableau vide" lignes={[]} cleLigne={() => ""} colonnes={[{ cle: "titre", titre: "Séquence" }]} messageVide="Aucune séquence à vérifier." />
      </Section>

      <Section titre="États d'écran">
        <div className="grid gap-4 md:grid-cols-3">
          <EtatEcran etat="chargement" />
          <EtatEcran etat="vide" message="Vous n'avez encore déposé aucune archive." />
          <EtatEcran etat="erreur" message="Impossible de charger vos archives." reessayer={() => undefined} />
        </div>
      </Section>

      <Section titre="En-têtes">
        <div className="overflow-visible rounded-lg border border-bordure pb-72">
          <p className="px-4 py-2 text-petit text-secondaire">Site, connecté (ouvrir le menu « Mon espace »)</p>
          <EnTeteSite utilisateur={CREATRICE} afficherRecherche />
        </div>
        <div className="rounded-lg border border-bordure">
          <p className="px-4 py-2 text-petit text-secondaire">Site, non connecté, accueil (recherche masquée)</p>
          <EnTeteSite utilisateur={null} afficherRecherche={false} />
        </div>
        <div className="rounded-lg border border-bordure">
          <p className="px-4 py-2 text-petit text-secondaire">Archiveur (écrans de moins de 1024 px)</p>
          <EnTeteArchiveur utilisateur={ARCHIVEUR} />
        </div>
        <div className="rounded-lg border border-bordure">
          <p className="px-4 py-2 text-petit text-secondaire">Admin (écrans de moins de 1024 px)</p>
          <EnTeteAdmin utilisateur={ADMIN} />
        </div>
      </Section>

      <Section titre="Menus de gauche">
        <div className="flex flex-wrap gap-6">
          <NavigationArchiveur utilisateur={ARCHIVEUR} aVerifier={1} className="h-[560px] w-[264px] rounded-lg border" />
          <NavigationAdmin
            utilisateur={ADMIN}
            compteurs={{ education: 3, archiveurs: 2, signalements: 1 }}
            className="h-[560px] w-[264px] rounded-lg border"
          />
        </div>
      </Section>

      <Section titre="Pied de page">
        <div className="rounded-lg border border-bordure">
          <PiedDePage />
        </div>
      </Section>
    </main>
  );
}
