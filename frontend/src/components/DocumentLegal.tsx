"use client";

import { useLocale, useTranslations } from "next-intl";
import { Onglets } from "@/components/Onglets";
import { DERNIERE_MISE_A_JOUR, ONGLETS_CONDITIONS, type Article } from "@/contenu/conditions";
import { useFormats } from "@/lib/formats";

/** Les deux documents légaux, séparés : chacun a sa page et sa fenêtre de lecture. */
export type NomDocument = "conditions" | "confidentialite";

export const HREF_DOCUMENTS: Record<NomDocument, string> = {
  conditions: "/conditions",
  confidentialite: "/confidentialite",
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

/** Date de mise à jour ; en arabe et en anglais, le rappel que la version française fait foi. */
export function DateMiseAJour() {
  const t = useTranslations("documents_legaux");
  const f = useFormats();
  const francais = useLocale() === "fr";
  return (
    <div className="flex flex-col gap-1 text-petit text-secondaire">
      <p>{t("mise_a_jour", { date: f.dateLongue(DERNIERE_MISE_A_JOUR) })}</p>
      {!francais && <p>{t("version_fait_foi")}</p>}
    </div>
  );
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
  const t = useTranslations("documents_legaux");
  if (document === "confidentialite") return <Articles articles={t.raw("confidentialite") as Article[]} />;
  const initial = ONGLETS_CONDITIONS.find((o) => o === onglet) ?? ONGLETS_CONDITIONS[0];
  return (
    <Onglets
      onglets={ONGLETS_CONDITIONS.map((id) => ({
        id,
        libelle: t(`onglets.${id}.libelle`),
        contenu: <Articles articles={t.raw(`onglets.${id}.articles`) as Article[]} />,
      }))}
      initial={initial}
      libelle={t("sections_conditions")}
      onChangement={onChangementOnglet}
    />
  );
}
