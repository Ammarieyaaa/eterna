import { useTranslations } from "next-intl";
import { BASE_API } from "@/lib/api";
import { suiteInterne } from "@/lib/redirection";

/**
 * « Continuer avec Google » (PX-01). Un vrai lien : l'API envoie vers Google, puis revient
 * sur le site. Rien ne part chez Google à part l'identité de la personne (règle 5).
 */
export function BoutonGoogle({ suite }: { suite?: string | null }) {
  const t = useTranslations("google");
  const page = suiteInterne(suite ?? null) ?? "/";
  return (
    <a
      href={`${BASE_API}/comptes/google?suite=${encodeURIComponent(page)}`}
      className="relative flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-bordure-forte bg-fond px-4 text-corps text-encre transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-encre"
    >
      <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        />
      </svg>
      <span className="font-medium">{t("continuer")}</span>
    </a>
  );
}

/** Codes de `?erreur=` après un retour de Google ; leurs messages sont dans « google.erreurs ». */
export const ERREURS_GOOGLE = ["google", "google_indisponible", "google_equipe"] as const;
export type ErreurGoogle = (typeof ERREURS_GOOGLE)[number];

/** Le code d'erreur de Google s'il est connu, sinon null (jamais un texte venu de l'adresse). */
export function erreurGoogle(code: string | null): ErreurGoogle | null {
  return (ERREURS_GOOGLE as readonly string[]).includes(code ?? "") ? (code as ErreurGoogle) : null;
}
