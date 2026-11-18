"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState } from "react";
import { EtatEcran } from "@/components/EtatEcran";
import { Onglets, type Onglet } from "@/components/Onglets";
import {
  DERNIERE_MISE_A_JOUR,
  ONGLETS_CONDITIONS,
  type OngletConditions,
} from "@/contenu/conditions";

// ---------------------------------------------------------------------------
// Squelette de chargement pour un article
// ---------------------------------------------------------------------------

function SqueletteArticle() {
  return (
    <div className="animate-pulse space-y-3" aria-hidden="true">
      <div className="h-5 w-2/5 rounded bg-sureleve" />
      <div className="h-4 rounded bg-surface" />
      <div className="h-4 rounded bg-surface" />
      <div className="h-4 w-4/5 rounded bg-surface" />
    </div>
  );
}

function SqueletteOnglets() {
  return (
    <div>
      {/* Barre d'onglets squelette */}
      <div
        className="mb-6 flex gap-6 border-b border-bordure"
        aria-hidden="true"
      >
        {["w-36", "w-40", "w-32"].map((largeur, i) => (
          <div
            key={i}
            className={`${largeur} h-9 animate-pulse rounded bg-sureleve pb-3`}
          />
        ))}
      </div>
      {/* Articles squelettes */}
      <div className="space-y-10" aria-hidden="true">
        {[1, 2, 3].map((i) => (
          <SqueletteArticle key={i} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Article individuel
// ---------------------------------------------------------------------------

function ArticleConditions({ titre, corps }: { titre: string; corps: string }) {
  return (
    <article className="space-y-2">
      <h2 className="text-h3 font-semibold text-encre">{titre}</h2>
      <p className="text-corps leading-relaxed text-secondaire">{corps}</p>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Contenu d'un onglet
// ---------------------------------------------------------------------------

function ContenuOnglet({ onglet }: { onglet: OngletConditions }) {
  if (onglet.articles.length === 0) {
    return (
      <EtatEcran
        etat="vide"
        message="Aucun article disponible pour cet onglet pour l'instant."
        className="mt-4"
      />
    );
  }

  return (
    <div className="space-y-10">
      {onglet.articles.map((article) => (
        <ArticleConditions
          key={article.titre}
          titre={article.titre}
          corps={article.corps}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bloc des onglets (lit le paramètre ?onglet=)
// ---------------------------------------------------------------------------

function BlocConditions() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Détermine l'onglet initial depuis le paramètre URL ?onglet=
  const ongletParam = searchParams.get("onglet") ?? undefined;
  const ongletInitial =
    ONGLETS_CONDITIONS.find((o) => o.id === ongletParam)?.id ??
    ONGLETS_CONDITIONS[0]?.id;

  // État simulé : « ok » en production. À brancher sur une vraie API si
  // les textes deviennent dynamiques ; « erreur » permet de tester l'état.
  const [etat] = useState<"ok" | "chargement" | "erreur">("ok");

  const reessayer = useCallback(() => {
    // En production : relancer la requête API ici et remettre l'état à « ok ».
  }, []);

  // Met à jour l'URL lors du changement d'onglet (liens depuis A2, pied de
  // page et B4 utilisent le paramètre ?onglet=)
  function surChangementOnglet(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("onglet", id);
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  if (etat === "chargement") {
    return <SqueletteOnglets />;
  }

  if (etat === "erreur") {
    return (
      <EtatEcran
        etat="erreur"
        message="Impossible de charger les conditions d'utilisation. Vérifiez votre connexion et réessayez."
        reessayer={reessayer}
        className="mt-8"
      />
    );
  }

  const onglets: Onglet[] = ONGLETS_CONDITIONS.map((onglet) => ({
    id: onglet.id,
    libelle: onglet.libelle,
    contenu: <ContenuOnglet onglet={onglet} />,
  }));

  return (
    <Onglets
      onglets={onglets}
      initial={ongletInitial}
      libelle="Sections des conditions d'utilisation"
      onChangement={surChangementOnglet}
    />
  );
}

// ---------------------------------------------------------------------------
// Composant client principal (exporté pour la page)
// ---------------------------------------------------------------------------

export function PageConditionsClient() {
  return (
    <div className="mx-auto max-w-[860px] px-6 py-16 lg:px-8">
      {/* En-tête */}
      <header className="mb-10">
        <h1 className="text-h1 font-semibold text-encre">
          Conditions d&apos;utilisation
        </h1>
        <p className="mt-2 text-petit text-secondaire">
          Mise à jour le {DERNIERE_MISE_A_JOUR}
        </p>
      </header>

      {/* Onglets dans Suspense pour useSearchParams (requis Next.js 15) */}
      <Suspense fallback={<SqueletteOnglets />}>
        <BlocConditions />
      </Suspense>
    </div>
  );
}
