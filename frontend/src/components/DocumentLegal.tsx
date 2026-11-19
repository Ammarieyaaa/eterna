"use client";

import { Onglets } from "@/components/Onglets";
import { ARTICLES_CONFIDENTIALITE, DERNIERE_MISE_A_JOUR, ONGLETS_CONDITIONS, type Article } from "@/contenu/conditions";

/** Les deux documents légaux, séparés : chacun a sa page et sa fenêtre de lecture. */
export type NomDocument = "conditions" | "confidentialite";

export const DOCUMENTS: Record<NomDocument, { titre: string; href: string }> = {
  conditions: { titre: "Conditions d'utilisation", href: "/conditions" },
  confidentialite: { titre: "Confidentialité", href: "/confidentialite" },
};

function Articles({ articles }: { articles: Article[] }) {
  return (
    <div className="space-y-8">
      {articles.map((article) => (
        <article key={article.titre} className="space-y-2">
          <h3 className="text-h3 font-semibold text-encre">{article.titre}</h3>
          <p className="text-corps leading-relaxed text-secondaire">{article.corps}</p>
        </article>
      ))}
    </div>
  );
}

export function DateMiseAJour() {
  return <p className="text-petit text-secondaire">Mise à jour le {DERNIERE_MISE_A_JOUR}</p>;
}

/**
 * Corps d'un document légal, sans titre (la page ou la fenêtre le porte).
 * Conditions : un onglet par profil ; confidentialité : une seule suite d'articles.
 */
export function CorpsDocument({
  document,
  onglet,
  onChangementOnglet,
}: {
  document: NomDocument;
  /** Onglet des conditions ouvert au départ (« createurs » ou « archiveurs »). */
  onglet?: string;
  onChangementOnglet?: (id: string) => void;
}) {
  if (document === "confidentialite") return <Articles articles={ARTICLES_CONFIDENTIALITE} />;
  const initial = ONGLETS_CONDITIONS.find((o) => o.id === onglet)?.id ?? ONGLETS_CONDITIONS[0]?.id;
  return (
    <Onglets
      onglets={ONGLETS_CONDITIONS.map((o) => ({ id: o.id, libelle: o.libelle, contenu: <Articles articles={o.articles} /> }))}
      initial={initial}
      libelle="Sections des conditions d'utilisation"
      onChangement={onChangementOnglet}
    />
  );
}
