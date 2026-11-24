/**
 * Textes des Conditions d'utilisation d'Eterna.
 *
 * IMPORTANT : ces textes sont des exemples fournis pour le hackathon.
 * Ils doivent être relus et validés par un juriste avant tout lancement
 * en production. Ils ne constituent pas un avis juridique.
 *
 * Règle éthique 11 : la commission de 20 % pour Eterna et 80 % pour
 * l'archiveur est mentionnée explicitement dans l'onglet « Pour les archiveurs ».
 * La confidentialité est un document séparé (ARTICLES_CONFIDENTIALITE).
 */

export type Article = {
  titre: string;
  corps: string;
};

export type OngletConditions = {
  id: string;
  libelle: string;
  articles: Article[];
};

/** Mise à jour affichée en haut de la page. */
export const DERNIERE_MISE_A_JOUR = "17 novembre 2026";

/** Conditions d'utilisation : un onglet par profil (créateurs, archiveurs). */
export const ONGLETS_CONDITIONS: OngletConditions[] = [
  {
    id: "createurs",
    libelle: "Pour les créateurs",
    articles: [
      {
        titre: "1. Objet et champ d'application",
        corps:
          "Les présentes conditions régissent l'accès des créateurs (réalisateurs, documentaristes, enseignants et toute personne physique ou morale cherchant à obtenir une licence d'utilisation) à la plateforme Eterna. En vous inscrivant, vous acceptez ces conditions dans leur intégralité.",
      },
      {
        titre: "2. Création de compte",
        corps:
          "Vous devez créer un compte personnel avec une adresse électronique valide. Vous êtes responsable de la confidentialité de vos identifiants. Toute activité effectuée depuis votre compte est présumée être la vôtre. Eterna se réserve le droit de suspendre un compte en cas d'utilisation frauduleuse.",
      },
      {
        titre: "3. Types de licences disponibles",
        corps:
          "Trois types de licences sont proposés : (a) Documentaire – pour toute œuvre audiovisuelle à vocation documentaire ou informative ; (b) Réseaux sociaux – pour la diffusion sur les plateformes numériques dans les limites de durée définies lors de l'achat ; (c) Éducation – gratuite sur justificatif d'appartenance à un établissement d'enseignement reconnu, pour un usage strictement pédagogique et non commercial.",
      },
      {
        titre: "4. Licence éducation – conditions particulières",
        corps:
          "La licence éducation est accordée gratuitement aux enseignants et établissements scolaires sur présentation d'un justificatif valide (carte professionnelle, attestation d'établissement). Elle est limitée à un usage pédagogique non commercial en salle de classe ou en ligne dans le cadre d'un cours. Toute diffusion publique ou commerciale est interdite sous cette licence.",
      },
      {
        titre: "5. Droits conférés par la licence",
        corps:
          "Chaque licence confère un droit d'utilisation non exclusif, non cessible et limité à la séquence achetée pour l'usage défini. Les séquences ne peuvent pas être revendues, sous-licenciées ou redistribuées sans accord écrit préalable d'Eterna et de l'archiveur propriétaire des droits.",
      },
      {
        titre: "6. Obligations du créateur",
        corps:
          "Le créateur s'engage à : respecter les droits moraux des personnes filmées ; mentionner la source (Eterna et l'archiveur) dans les œuvres finales selon les modalités précisées dans la licence ; ne pas utiliser les séquences à des fins illicites, discriminatoires ou contraires aux valeurs éthiques de la plateforme.",
      },
      {
        titre: "7. Responsabilité et litiges",
        corps:
          "Eterna agit en tant qu'intermédiaire technique et n'est pas responsable du contenu des archives. En cas de litige concernant une séquence, le créateur doit contacter Eterna par écrit. Les présentes conditions sont régies par le droit français. Tout litige sera soumis à la juridiction compétente de Paris.",
      },
    ],
  },
  {
    id: "archiveurs",
    libelle: "Pour les archiveurs",
    articles: [
      {
        titre: "1. Rôle et responsabilités de l'archiveur",
        corps:
          "L'archiveur est la personne physique ou morale (famille, fonds documentaire, radio, télévision) qui dépose des archives audiovisuelles sur Eterna. Il est seul responsable de la légalité du contenu déposé, des droits afférents et de la véracité des informations fournies.",
      },
      {
        titre: "2. Processus de dépôt et validation",
        corps:
          "Chaque archive déposée est traitée par l'IA d'Eterna (restauration, transcription, découpage en séquences). Aucune séquence n'est publiée sans la validation explicite de l'archiveur. L'archiveur doit vérifier, corriger si nécessaire, et signer chaque séquence avant publication. La signature constitue une attestation datée inscrite au journal immuable d'Eterna.",
      },
      {
        titre: "3. Commission et reversements – règle éthique 11",
        corps:
          "La commission d'Eterna est fixée à 20 % du prix de vente de chaque licence. L'archiveur perçoit 80 % du montant hors taxes. Cette répartition est affichée clairement à l'archiveur lors de la fixation des prix et sur chaque relevé de compte. Les reversements sont effectués mensuellement par virement, dès que le solde dépasse 10 DT.",
      },
      {
        titre: "4. Tarification et liberté de prix",
        corps:
          "L'archiveur fixe librement le prix de chaque licence (documentaire, réseaux sociaux). La licence éducation est toujours gratuite pour l'acheteur ; Eterna ne prélève pas de commission sur ces licences. L'archiveur peut modifier ses tarifs à tout moment ; les licences déjà vendues ne sont pas affectées.",
      },
      {
        titre: "5. Droit de retrait et modération",
        corps:
          "L'archiveur peut demander le retrait d'une séquence à tout moment. La demande bloque immédiatement l'accès à la séquence. L'équipe Eterna examine la demande et prend une décision définitive dans un délai de 48 heures ouvrées. Toute décision est inscrite au journal immuable. Les licences en cours au moment du retrait sont honorées selon leurs termes.",
      },
      {
        titre: "6. Conservation de l'original et intégrité",
        corps:
          "L'original déposé par l'archiveur est conservé intact, avec son empreinte SHA-256. Aucune modification n'est apportée à l'original. Les couches ajoutées par l'IA (transcription, sous-titres, restauration) sont distinctes et marquées « produit par IA ». L'archiveur peut télécharger son original à tout moment.",
      },
    ],
  },
];

/** Politique de confidentialité : document à part, sans onglets. */
export const ARTICLES_CONFIDENTIALITE: Article[] = [
      {
        titre: "1. Données collectées",
        corps:
          "Eterna collecte les données nécessaires au fonctionnement de la plateforme : adresse électronique, nom d'affichage, informations de paiement (traitées par un prestataire certifié PCI-DSS), et les archives déposées par les archiveurs. Aucune donnée n'est collectée à des fins publicitaires.",
      },
      {
        titre: "2. Utilisation des données",
        corps:
          "Les données personnelles sont utilisées exclusivement pour : la gestion de votre compte, le traitement des transactions, l'amélioration de la plateforme et la conformité légale. Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, de suppression et de portabilité de vos données. Pour exercer ces droits, contactez privacy@eterna.tn.",
      },
      {
        titre: "3. Archives et intelligence artificielle",
        corps:
          "Les archives déposées sont traitées en local par les outils d'IA d'Eterna. Aucune archive n'est envoyée à un fournisseur d'IA tiers. Les archives ne servent pas à entraîner des modèles d'IA sans accord explicite et séparé de l'archiveur. Les transcriptions générées par l'IA sont marquées « non relues » jusqu'à validation par l'archiveur.",
      },
      {
        titre: "4. Cookies et sécurité",
        corps:
          "Eterna utilise un cookie de session sécurisé (HttpOnly, Secure, SameSite=Lax) pour maintenir votre connexion. Aucun cookie publicitaire ou de traçage tiers n'est utilisé. Les mots de passe sont hachés avec l'algorithme Argon2. Les connexions sont limitées en débit pour prévenir les attaques par force brute.",
      },
    ];
